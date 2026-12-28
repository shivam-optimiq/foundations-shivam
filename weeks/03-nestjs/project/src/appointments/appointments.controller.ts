import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { idFromText } from '../common/ids.js';
import { OrgId } from '../common/org-id.decorator.js';
import { createAppointmentSchema, statusFilterSchema, type CreateAppointment, type StatusFilter } from './appointments.schemas.js';
import { AppointmentsService } from './appointments.service.js';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  //1. list all
  @Get()   // GET /appointments  or  /appointments?status=value
  findAll(@OrgId() orgId: number, @Query('status', { schema: statusFilterSchema }) status?: StatusFilter) {
    return this.appointments.findAll(orgId, status);
  }

  //2. get one
  @Get(':id')    // GET /appointments/:id
  findOne(@OrgId() orgId: number, @Param('id', { schema: idFromText }) id: number) {
    return this.appointments.findOne(orgId, id);
  }

  //3. create
  @Post() // POST /appointments
  create(@OrgId() orgId: number, @Body({ schema: createAppointmentSchema }) body: CreateAppointment) {
    return this.appointments.create(orgId, body);
  }
  //4. cancel
  @Patch(':id/cancel') //PATCH /appointments/:id/cancel
  cancel(@OrgId() orgId: number, @Param('id', { schema: idFromText }) id: number) {
    return this.appointments.cancel(orgId, id);
  }

}
