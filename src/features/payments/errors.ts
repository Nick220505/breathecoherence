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

export class PayPalCaptureFailedError extends Error {
  constructor() {
    super('Failed to capture the PayPal payment');
    this.name = 'PayPalCaptureFailedError';
  }
}
