import { Field, InputType, Int, ObjectType } from '@nestjs/graphql';

@ObjectType('Appointment')
export class AppointmentModel {
  @Field(() => Int) id: number;
  @Field(() => Int) patientId: number;
  @Field(() => Int) providerId: number;
  @Field() startsAt: Date;
  @Field() endsAt: Date;
  @Field() status: string; // GraphQL enums can't contain "-", so "checked-in" stays a string
  @Field() createdAt: Date;
}

@ObjectType()
export class AppointmentPage {
  @Field(() => [AppointmentModel]) nodes: AppointmentModel[];
  @Field(() => String, { nullable: true }) endCursor: string | null;
  @Field() hasNextPage: boolean;
}

@InputType()
export class BookAppointmentInput {
  @Field(() => Int) patientId: number;
  @Field(() => Int) providerId: number;
  @Field() startsAt: string; // text, so the same Zod schema can check it
  @Field() endsAt: string;
}
