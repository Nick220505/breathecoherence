export class PaymentIntentCreationFailedError extends Error {
  constructor() {
    super('Failed to create payment intent');
    this.name = 'PaymentIntentCreationFailedError';
  }
}
