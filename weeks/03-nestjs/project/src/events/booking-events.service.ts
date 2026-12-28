import { randomUUID } from 'node:crypto';
import { jetstream } from '@nats-io/jetstream';
import type { NatsConnection } from '@nats-io/transport-node';
import { Injectable, Logger, type OnApplicationShutdown, type OnModuleInit } from '@nestjs/common';
import type { Appointment } from '../db/schema.js';
import type { BookedEvent } from './booked-event.js';
import { connectNats, SUBJECT } from './nats.js';

@Injectable()
export class BookingEvents implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(BookingEvents.name);
  private connection: NatsConnection;

  async onModuleInit() {
    this.connection = await connectNats();
  }

  async appointmentBooked(appointment: Appointment): Promise<void> {
    const event: BookedEvent = {
      eventId: randomUUID(),
      organizationId: appointment.organizationId,
      appointmentId: appointment.id,
      patientId: appointment.patientId,
    };

    // hand it to NATS and reply straight away, the worker does the rest
    try {
      await jetstream(this.connection).publish(SUBJECT, JSON.stringify(event));
    } catch (error) {
      // Already saved, so don't fail the booking. This event is lost (an outbox would fix that)
      this.logger.error(`Could not publish event for appointment ${appointment.id}`, error);
    }
  }

  async onApplicationShutdown() {
    await this.connection?.drain();
  }
}
