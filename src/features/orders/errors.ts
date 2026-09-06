export class OrderEmailSendFailedError extends Error {
  constructor() {
    super('Failed to send order confirmation email');
    this.name = 'OrderEmailSendFailedError';
  }
}

export class OrderNotFoundError extends Error {
  constructor() {
    super('Order not found');
    this.name = 'OrderNotFoundError';
  }
}
