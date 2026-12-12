export class AppointmentSlotUnavailableError extends Error {
  constructor() {
    super('This appointment slot is no longer available');
    this.name = 'AppointmentSlotUnavailableError';
  }
}

export class AppointmentNotFoundError extends Error {
  constructor() {
    super('Appointment not found');
    this.name = 'AppointmentNotFoundError';
  }
}
