export class CheckoutTotalChangedError extends Error {
  constructor() {
    super('The total of the order changed');
    this.name = 'CheckoutTotalChangedError';
  }
}

export class PaymentIntentCreationFailedError extends Error {
  constructor() {
    super('Failed to create payment intent');
    this.name = 'PaymentIntentCreationFailedError';
  }
}

export class PayPalPaymentCreationFailedError extends Error {
  constructor() {
    super('Failed to create the PayPal payment');
    this.name = 'PayPalPaymentCreationFailedError';
  }
}
