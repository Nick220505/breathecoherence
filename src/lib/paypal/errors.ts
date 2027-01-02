const REJECTION_STATUSES = [400, 403, 404, 422];
const DECLINE_ISSUES = [
  'CARD_EXPIRED',
  'INSTRUMENT_DECLINED',
  'PAYER_CANNOT_PAY',
  'REDIRECT_PAYER_FOR_ALTERNATE_FUNDING',
  'TRANSACTION_REFUSED',
];

interface PayPalErrorDetails {
  status?: number;
  issue?: string;
  reason?: string;
}

export class PayPalApiError extends Error {
  readonly isRejection: boolean;
  readonly isDecline: boolean;
  readonly isNotFound: boolean;
  readonly reason: string;

  constructor(
    message: string,
    { status, issue, reason }: PayPalErrorDetails = {},
  ) {
    super(message);
    this.name = 'PayPalApiError';
    this.isRejection =
      status !== undefined && REJECTION_STATUSES.includes(status);
    this.isDecline =
      this.isRejection && issue !== undefined && DECLINE_ISSUES.includes(issue);
    this.isNotFound = status === 404;
    this.reason = reason ?? message;
  }
}
