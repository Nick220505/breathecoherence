export class OrderEmailSendFailedError extends Error {
  constructor() {
    super('Failed to send order confirmation email');
    this.name = 'OrderEmailSendFailedError';
  }
}

export class TooManyReservationsError extends Error {
  constructor() {
    super('The customer reached the limit of open reservations');
    this.name = 'TooManyReservationsError';
  }
}

export class ReservationTooLargeError extends Error {
  constructor() {
    super('The order has too many units to reserve');
    this.name = 'ReservationTooLargeError';
  }
}

export class OrderNotFoundError extends Error {
  constructor() {
    super('Order not found');
    this.name = 'OrderNotFoundError';
  }
}

export class OrderStatusTransitionError extends Error {
  constructor() {
    super('The order cannot be changed to this status');
    this.name = 'OrderStatusTransitionError';
  }
}

export class OrderAlreadyProcessedError extends Error {
  constructor() {
    super('This order has already been processed');
    this.name = 'OrderAlreadyProcessedError';
  }
}

export class OrderCancelledError extends Error {
  constructor() {
    super('This order was cancelled');
    this.name = 'OrderCancelledError';
  }
}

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
