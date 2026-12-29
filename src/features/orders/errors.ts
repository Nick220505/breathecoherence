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

export class CheckoutTotalChangedError extends Error {
  constructor() {
    super('The total of the order changed');
    this.name = 'CheckoutTotalChangedError';
  }
}
