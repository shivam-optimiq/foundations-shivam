import type { AppointmentStatus } from '../db/schema.js';

export class InvalidTransitionError extends Error {}

// Week 1 state machine, but it starts from the status saved in the database
export class AppointmentLifecycle {
  constructor(private currentStatus: AppointmentStatus) {}

  get status(): AppointmentStatus {
    return this.currentStatus;
  }

  checkIn(): void {
    if (this.currentStatus !== 'scheduled') {
      throw new InvalidTransitionError(`Cannot check in a ${this.currentStatus} appointment`);
    }
    this.currentStatus = 'checked-in';
  }

  complete(): void {
    if (this.currentStatus !== 'checked-in') {
      throw new InvalidTransitionError(`Cannot complete a ${this.currentStatus} appointment`);
    }
    this.currentStatus = 'completed';
  }

  cancel(): void {
    if (this.currentStatus !== 'scheduled' && this.currentStatus !== 'checked-in') {
      throw new InvalidTransitionError(`Cannot cancel a ${this.currentStatus} appointment`);
    }
    this.currentStatus = 'cancelled';
  }
}
