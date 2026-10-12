export class PaymentAccessDeniedError extends Error {
  constructor() {
    super('Unauthorized to access this payment');
    this.name = 'PaymentAccessDeniedError';
  }
}

export class PaymentOrderNotFoundError extends Error {
  constructor() {
    super('Order not found for this payment');
    this.name = 'PaymentOrderNotFoundError';
  }
}

export class InvalidWebhookSignatureError extends Error {
  constructor() {
    super('Webhook signature verification failed');
    this.name = 'InvalidWebhookSignatureError';
  }
}
