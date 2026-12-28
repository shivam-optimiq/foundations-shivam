import { randomUUID } from 'node:crypto';
import { jetstream } from '@nats-io/jetstream';
import { connect } from '@nats-io/transport-node';

const event = {
  eventId: randomUUID(),
  organizationId: 1,
  appointmentId: Number(process.argv[2]), // an appointment of Clinic A
  patientId: 1,
};

const connection = await connect({ servers: process.env.NATS_URL ?? 'nats://localhost:4222' });
const js = jetstream(connection);
await js.publish('appointment.booked', JSON.stringify(event));
await js.publish('appointment.booked', JSON.stringify(event));
console.log('Sent twice:', event.eventId);
await connection.drain();
