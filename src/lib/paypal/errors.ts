const REJECTION_STATUSES = [400, 403, 404, 422];

interface PayPalErrorDetails {
  status?: number;
  reason?: string;
}

export class PayPalApiError extends Error {
  readonly isRejection: boolean;
  readonly reason: string;

  constructor(message: string, { status, reason }: PayPalErrorDetails = {}) {
    super(message);
    this.name = 'PayPalApiError';
    this.isRejection =
      status !== undefined && REJECTION_STATUSES.includes(status);
    this.reason = reason ?? message;
  }
}
