import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { processedEvents } from '../db/schema.js';
import type { BookedEvent } from './booked-event.js';

@Injectable()
export class EventProcessor {
  constructor(@InjectDrizzle() private readonly db: NodePgDatabase) {}

  // true = processed now, false = we already had this event
  async processOnce(event: BookedEvent): Promise<boolean> {
    const [isNew] = await this.db
      .insert(processedEvents)
      .values({ eventId: event.eventId })
      .onConflictDoNothing()
      .returning();
    return isNew !== undefined;
  }
}
