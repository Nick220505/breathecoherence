export class RefundNotFoundError extends Error {
  constructor() {
    super('Refund not found');
    this.name = 'RefundNotFoundError';
  }
}

export class RefundActionNotAllowedError extends Error {
  constructor() {
    super('The refund no longer allows this action');
    this.name = 'RefundActionNotAllowedError';
  }
}

export class RefundRejectedError extends Error {
  readonly reason: string;

  constructor(reason: string) {
    super(`The payment provider rejected the refund: ${reason}`);
    this.name = 'RefundRejectedError';
    this.reason = reason;
  }
}
