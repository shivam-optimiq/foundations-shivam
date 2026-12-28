import { z } from 'zod';
import { appointmentStatus } from '../db/schema.js';

const dateTime = z.iso.datetime({ offset: true }).transform((text) => new Date(text));

export const createAppointmentSchema = z.object({
  patientId: z.number().int().positive(),
  providerId: z.number().int().positive(),
  startsAt: dateTime,
  endsAt: dateTime,
}).refine((a) => a.endsAt > a.startsAt, {
  message: 'endsAt must be after startsAt',
  path: ['endsAt'],
});

export type CreateAppointment = z.infer<typeof createAppointmentSchema>

// ?status= is optional, but must be one of the statuses in the database
export const statusFilterSchema = z.enum(appointmentStatus.enumValues).optional();

export type StatusFilter = z.infer<typeof statusFilterSchema>
