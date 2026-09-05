export class UserHasOrdersError extends Error {
  constructor() {
    super('Cannot delete user with existing orders');
    this.name = 'UserHasOrdersError';
  }
}
