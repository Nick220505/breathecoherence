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

export class StripeWebhookSecretMissingError extends Error {
  constructor() {
    super('STRIPE_WEBHOOK_SECRET is not configured');
    this.name = 'StripeWebhookSecretMissingError';
  }
}

export class PayPalWebhookIdMissingError extends Error {
  constructor() {
    super('PAYPAL_WEBHOOK_ID is not configured');
    this.name = 'PayPalWebhookIdMissingError';
  }
}

export class PaymentAmountMismatchError extends Error {
  constructor() {
    super('The payment does not match the order total');
    this.name = 'PaymentAmountMismatchError';
  }
}

export class PayPalPaymentDeclinedError extends Error {
  constructor() {
    super('PayPal declined the payment');
    this.name = 'PayPalPaymentDeclinedError';
  }
}

export class PayPalCaptureFailedError extends Error {
  constructor() {
    super('Failed to capture the PayPal payment');
    this.name = 'PayPalCaptureFailedError';
  }
}
