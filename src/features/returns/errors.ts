export class ReturnRequestNotAllowedError extends Error {
  constructor() {
    super('A return can only be requested for a paid or shipped order');
    this.name = 'ReturnRequestNotAllowedError';
  }
}

export class ReturnRequestAlreadyExistsError extends Error {
  constructor() {
    super('A return request for this order is still waiting for review');
    this.name = 'ReturnRequestAlreadyExistsError';
  }
}

export class ReturnQuantityExceededError extends Error {
  constructor() {
    super('The request includes more units than the order can still return');
    this.name = 'ReturnQuantityExceededError';
  }
}

export class ReturnRequestNotFoundError extends Error {
  constructor() {
    super('Return request not found');
    this.name = 'ReturnRequestNotFoundError';
  }
}

export class ReturnRequestAlreadyResolvedError extends Error {
  constructor() {
    super('Return request has already been resolved');
    this.name = 'ReturnRequestAlreadyResolvedError';
  }
}
