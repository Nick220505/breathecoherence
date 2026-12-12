export class AppointmentSlotUnavailableError extends Error {
  constructor() {
    super('This appointment slot is no longer available');
    this.name = 'AppointmentSlotUnavailableError';
  }
}
