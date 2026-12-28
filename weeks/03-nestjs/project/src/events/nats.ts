import { AckPolicy, jetstreamManager } from '@nats-io/jetstream';
import { connect, nanos, type NatsConnection } from '@nats-io/transport-node';

export const STREAM = 'APPOINTMENTS';
export const SUBJECT = 'appointment.booked';
export const WORKER = 'booking-worker';

export async function connectNats(): Promise<NatsConnection> {
  const connection = await connect({ servers: process.env.NATS_URL ?? 'nats://localhost:4222' });
  const manager = await jetstreamManager(connection);

  // The stream stores messages on disk. Safe to repeat if it already exists
  await manager.streams.add({ name: STREAM, subjects: [SUBJECT] });
  // NATS remembers this worker's position, even while it is off
  await manager.consumers.add(STREAM, {
    durable_name: WORKER,
    ack_policy: AckPolicy.Explicit,
    ack_wait: nanos(10_000), // no ack in 10 seconds = deliver again
  });
  return connection;
}
