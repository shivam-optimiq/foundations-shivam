import { jetstream, type JsMsg } from '@nats-io/jetstream';
import { Logger, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import { bookedEventSchema, type BookedEvent } from './events/booked-event.js';
import { EventProcessor } from './events/event-processor.service.js';
import { connectNats, STREAM, WORKER } from './events/nats.js';

@Module({
  imports: [DrizzleModule.forRoot({ drizzle, connection: process.env.DATABASE_URL! })],
  providers: [EventProcessor],
})
class WorkerModule {}

const logger = new Logger('Worker');
const app = await NestFactory.createApplicationContext(WorkerModule);
const processor = app.get(EventProcessor);
const connection = await connectNats();
const consumer = await jetstream(connection).consumers.get(STREAM, WORKER);
const messages = await consumer.consume({ max_messages: 1 });

process.once('SIGINT', () => void messages.close());
process.once('SIGTERM', () => void messages.close());
logger.log('Waiting for appointment.booked');

for await (const message of messages) {
  await handle(message);
}

await connection.drain();
await app.close();

async function handle(message: JsMsg): Promise<void> {
  let event: BookedEvent;
  try {
    event = bookedEventSchema.parse(message.json());
  } catch {
    logger.error('Bad message, dropping it');
    message.term(); // never send this again
    return;
  }

  try {
    const isNew = await processor.processOnce(event);
    message.ack(); // done, NATS can move on
    logger.log(isNew ? `Processed booking ${event.appointmentId}` : 'Already processed, skipped');
  } catch (error) {
    logger.warn(`Failed, retrying in 5 seconds: ${String(error)}`);
    message.nak(5000);
  }
}
