export class AppointmentSlotUnavailableError extends Error {
  constructor() {
    super('This appointment slot is no longer available');
    this.name = 'AppointmentSlotUnavailableError';
  }
}

export class ScheduleBlockNotAllowedError extends Error {
  constructor() {
    super('Only free future hours from Monday to Friday can be blocked');
    this.name = 'ScheduleBlockNotAllowedError';
  }
}

export class AppointmentNotFoundError extends Error {
  constructor() {
    super('Appointment not found');
    this.name = 'AppointmentNotFoundError';
  }
}
