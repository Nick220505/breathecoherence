export class OrderEmailSendFailedError extends Error {
  constructor() {
    super('Failed to send order confirmation email');
    this.name = 'OrderEmailSendFailedError';
  }
}
