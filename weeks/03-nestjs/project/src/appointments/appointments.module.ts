import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsResolver } from './appointments.resolver.js';
import { AppointmentsService } from './appointments.service.js';

@Module({
  imports: [EventsModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, AppointmentsResolver]
})
export class AppointmentsModule {}
