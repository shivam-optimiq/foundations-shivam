import { Module } from '@nestjs/common';
import { BookingEvents } from './booking-events.service.js';

@Module({
  providers: [BookingEvents],
  exports: [BookingEvents], // other modules may use this one
})
export class EventsModule {}
