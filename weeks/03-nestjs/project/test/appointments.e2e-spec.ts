import { randomUUID } from 'node:crypto';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { getDrizzleToken } from '@nestjs/drizzle';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { organizations, patients } from '../src/db/schema.js';
import { EventProcessor } from '../src/events/event-processor.service.js';

describe('Appointments (e2e)', () => {
  let app: NestFastifyApplication;
  let db: NodePgDatabase;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    db = app.get<NodePgDatabase>(getDrizzleToken());
    await migrate(db, { migrationsFolder: './drizzle' });
  });

  afterAll(async () => {
    await app.close();
  });

  // Every test gets its own clinic, so tests never affect each other
  async function newClinic() {
    const [org] = await db.insert(organizations).values({ name: 'Test clinic' }).returning();
    const [patient] = await db
      .insert(patients)
      .values({ organizationId: org.id, name: 'Test patient' })
      .returning();
    return { orgId: org.id, patientId: patient.id, providerId: org.id };
  }
  type Clinic = Awaited<ReturnType<typeof newClinic>>;

  const book = (clinic: Clinic, from: string, to: string) =>
    request(app.getHttpServer())
      .post('/appointments')
      .set('x-org-id', String(clinic.orgId))
      .send({
        patientId: clinic.patientId,
        providerId: clinic.providerId,
        startsAt: `2027-01-04T${from}:00Z`,
        endsAt: `2027-01-04T${to}:00Z`,
      });

  const cancel = (clinic: Clinic, id: number) =>
    request(app.getHttpServer())
      .patch(`/appointments/${id}/cancel`)
      .set('x-org-id', String(clinic.orgId));

  const graphql = (clinic: Clinic, query: string, variables = {}) =>
    request(app.getHttpServer())
      .post('/graphql')
      .set('x-org-id', String(clinic.orgId))
      .send({ query, variables });

  describe('tenant isolation', () => {
    it("never shows or changes another clinic's appointments", async () => {
      const a = await newClinic();
      const b = await newClinic();
      const { body } = await book(a, '10:00', '10:30').expect(201);
      const asB = String(b.orgId);
      const server = app.getHttpServer();

      await request(server).get(`/appointments/${body.id}`).set('x-org-id', asB).expect(404);
      await request(server).get('/appointments').set('x-org-id', asB).expect(200).expect([]);
      await cancel(b, body.id).expect(404);

      const page = await graphql(b, '{ appointments { nodes { id } } }').expect(200);
      expect(page.body.data.appointments.nodes).toEqual([]);
    });

    it("refuses to book another clinic's patient", async () => {
      const a = await newClinic();
      const b = await newClinic();
      await book({ ...b, patientId: a.patientId }, '10:00', '10:30').expect(404);
    });

    it('needs the x-org-id header', async () => {
      await request(app.getHttpServer()).get('/appointments').expect(400);
    });
  });

  describe('overlap rule', () => {
    it('refuses overlapping times but allows back to back', async () => {
      const clinic = await newClinic();
      await book(clinic, '10:00', '10:30').expect(201);
      await book(clinic, '10:15', '10:45').expect(409);
      await book(clinic, '10:30', '11:00').expect(201);
    });

    it('lets only one of two simultaneous bookings win', async () => {
      const clinic = await newClinic();
      const results = await Promise.all([
        book(clinic, '10:00', '10:30'),
        book(clinic, '10:00', '10:30'),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    });

    it('frees the time after a cancel, and cannot cancel twice', async () => {
      const clinic = await newClinic();
      const { body } = await book(clinic, '10:00', '10:30').expect(201);
      await cancel(clinic, body.id).expect(200);
      await cancel(clinic, body.id).expect(409);
      await book(clinic, '10:00', '10:30').expect(201);
    });
  });

  it('pages through appointments with a cursor', async () => {
    const clinic = await newClinic();
    const first = await book(clinic, '10:00', '10:30').expect(201);
    const second = await book(clinic, '11:00', '11:30').expect(201);
    const query = `query ($after: String) {
      appointments(first: 1, after: $after) { nodes { id } endCursor hasNextPage }
    }`;

    const page1 = (await graphql(clinic, query)).body.data.appointments;
    expect(page1.nodes).toEqual([{ id: second.body.id }]);
    expect(page1.hasNextPage).toBe(true);

    const page2 = (await graphql(clinic, query, { after: page1.endCursor })).body.data.appointments;
    expect(page2.nodes).toEqual([{ id: first.body.id }]);
    expect(page2.hasNextPage).toBe(false);

    const junk = await graphql(clinic, query, { after: 'junk' });
    expect(junk.body.errors[0].message).toBe('Invalid cursor');
  });

  it('handles the same event only once', async () => {
    const event = { eventId: randomUUID(), organizationId: 1, appointmentId: 1, patientId: 1 };
    const processor = new EventProcessor(db);

    expect(await processor.processOnce(event)).toBe(true);
    expect(await processor.processOnce(event)).toBe(false); // the repeat is skipped
  });
});
