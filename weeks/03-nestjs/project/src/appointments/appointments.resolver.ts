import { Args, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { OrgId } from '../common/org-id.decorator.js';
import { ZodPipe } from '../common/zod.pipe.js';
import { AppointmentModel, AppointmentPage, BookAppointmentInput } from './appointments.models.js';
import { createAppointmentSchema, type CreateAppointment } from './appointments.schemas.js';
import { AppointmentsService } from './appointments.service.js';

@Resolver(() => AppointmentModel)
export class AppointmentsResolver {
  constructor(private readonly service: AppointmentsService) {}

  @Query(() => AppointmentPage)
  appointments(
    @OrgId() orgId: number,
    @Args('first', { type: () => Int, defaultValue: 10 }) first: number,
    @Args('after', { type: () => String, nullable: true }) after?: string | null,
  ) {
    return this.service.findPage(orgId, first, after);
  }

  @Mutation(() => AppointmentModel)
  bookAppointment(
    @OrgId() orgId: number,
    @Args('input', { type: () => BookAppointmentInput }, new ZodPipe(createAppointmentSchema))
    input: CreateAppointment,
  ) {
    return this.service.create(orgId, input);
  }
}
