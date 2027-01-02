export class TooManyRequestsError extends Error {
  constructor() {
    super('Too many requests. Please wait before trying again');
    this.name = 'TooManyRequestsError';
  }
}
