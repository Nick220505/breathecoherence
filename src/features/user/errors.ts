export class UserHasOrdersError extends Error {
  constructor() {
    super('Cannot delete user with existing orders');
    this.name = 'UserHasOrdersError';
  }
}

export class UserNotFoundError extends Error {
  constructor() {
    super('User not found');
    this.name = 'UserNotFoundError';
  }
}
