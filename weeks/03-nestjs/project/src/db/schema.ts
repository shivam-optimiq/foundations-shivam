import { pgTable, integer, text, timestamp, pgEnum } from 'drizzle-orm/pg-core'

export const organizations = pgTable('organizations', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull()
})

export const patients = pgTable('patients', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  organizationId: integer('organization_id').notNull().references(() => organizations.id),
  name: text().notNull(),
})

export const appointmentStatus = pgEnum('appointment_status', [
  'scheduled', 'checked-in', 'completed', 'cancelled',
]);

export const appointments = pgTable('appointments', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  organizationId: integer('organization_id').notNull().references(() => organizations.id),
  patientId: integer('patient_id').notNull().references(() => patients.id),
  providerId: integer('provider_id').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  status: appointmentStatus().notNull().default('scheduled'),
  // precision 3 = milliseconds, the same as a JS Date, so cursors match exactly
  createdAt: timestamp('created_at', { withTimezone: true, precision: 3 }).notNull().defaultNow(),
});

// the type of one appointment row, worked out from the table above
export type Appointment = typeof appointments.$inferSelect;
export type AppointmentStatus = Appointment['status'];

// Event ids already handled. The primary key makes a repeat impossible
export const processedEvents = pgTable('processed_events', {
  eventId: text('event_id').primaryKey(),
  processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
});
