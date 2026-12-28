import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, lt, or } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { decodeCursor, encodeCursor, InvalidCursorError, type Cursor } from '../common/cursor.js';
import { OVERLAP_ERROR, postgresErrorCode } from '../common/postgres-error.js';
import { appointments, patients, type Appointment } from '../db/schema.js';
import { BookingEvents } from '../events/booking-events.service.js';
import { AppointmentLifecycle, InvalidTransitionError } from './appointment-status.js';
import type { CreateAppointment, StatusFilter } from './appointments.schemas.js';

export interface Page {
  nodes: Appointment[];
  endCursor: string | null;
  hasNextPage: boolean;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectDrizzle() private readonly db: NodePgDatabase,
    private readonly bookingEvents: BookingEvents,
  ) {}

  // every query below filters by orgId, so a clinic only ever sees its own rows

  //1. list all
  findAll(orgId: number, status?: StatusFilter): Promise<Appointment[]> {
    return this.db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.organizationId, orgId),
          status ? eq(appointments.status, status) : undefined, // undefined = no status filter
        ),
      )
      .orderBy(asc(appointments.startsAt), asc(appointments.id));
  }

  // the GraphQL list: newest first, one page at a time
  async findPage(orgId: number, first: number, after?: string | null): Promise<Page> {
    if (first < 1 || first > 100) throw new BadRequestException('first must be from 1 to 100');
    const cursor = after ? this.readCursor(after) : undefined;

    const rows = await this.db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.organizationId, orgId),
          cursor
            ? or(
                lt(appointments.createdAt, cursor.createdAt),
                and(eq(appointments.createdAt, cursor.createdAt), lt(appointments.id, cursor.id)),
              )
            : undefined,
        ),
      )
      .orderBy(desc(appointments.createdAt), desc(appointments.id))
      .limit(first + 1); // one extra row tells us if there is a next page

    const nodes = rows.slice(0, first);
    const last = nodes.at(-1);
    return {
      nodes,
      endCursor: last ? encodeCursor(last) : null,
      hasNextPage: rows.length > first,
    };
  }

  //2. get one
  async findOne(orgId: number, id: number): Promise<Appointment> {
    const [appointment] = await this.db
      .select()
      .from(appointments)
      .where(and(eq(appointments.organizationId, orgId), eq(appointments.id, id)));

    if (!appointment) throw new NotFoundException(`Appointment ${id} not found`);
    return appointment;
  }

  //3. create
  async create(orgId: number, input: CreateAppointment): Promise<Appointment> {
    // a clinic can only book its own patients
    const [patient] = await this.db
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.organizationId, orgId), eq(patients.id, input.patientId)));
    if (!patient) throw new NotFoundException(`Patient ${input.patientId} not found`);

    const appointment = await this.insert(orgId, input);
    await this.bookingEvents.appointmentBooked(appointment); // tell NATS
    return appointment;
  }

  //4. cancel
  async cancel(orgId: number, id: number): Promise<Appointment> {
    const appointment = await this.findOne(orgId, id);
    const lifecycle = new AppointmentLifecycle(appointment.status);

    try {
      lifecycle.cancel(); // the state machine decides if this is allowed
    } catch (error) {
      if (error instanceof InvalidTransitionError) throw new ConflictException(error.message);
      throw error;
    }

    const [updated] = await this.db
      .update(appointments)
      .set({ status: lifecycle.status })
      .where(
        and(
          eq(appointments.organizationId, orgId),
          eq(appointments.id, id),
          eq(appointments.status, appointment.status), // nobody changed it in between
        ),
      )
      .returning();

    if (!updated) throw new ConflictException('Appointment was changed by someone else');
    return updated;
  }

  private async insert(orgId: number, input: CreateAppointment): Promise<Appointment> {
    try {
      const [created] = await this.db
        .insert(appointments)
        .values({ ...input, organizationId: orgId })
        .returning();
      return created;
    } catch (error) {
      // Postgres refused it because the provider is busy
      if (postgresErrorCode(error) === OVERLAP_ERROR) {
        throw new ConflictException('Provider already has an appointment at that time');
      }
      throw error;
    }
  }

  private readCursor(text: string): Cursor {
    try {
      return decodeCursor(text);
    } catch (error) {
      if (error instanceof InvalidCursorError) throw new BadRequestException('Invalid cursor');
      throw error;
    }
  }
}
