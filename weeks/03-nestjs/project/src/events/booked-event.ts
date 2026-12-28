import { z } from 'zod';
import { idSchema } from '../common/ids.js';

export const bookedEventSchema = z.object({
  eventId: z.uuid(),
  organizationId: idSchema,
  appointmentId: idSchema,
  patientId: idSchema,
});
export type BookedEvent = z.infer<typeof bookedEventSchema>;
