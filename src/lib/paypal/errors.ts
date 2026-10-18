export class PayPalApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PayPalApiError';
  }
}
