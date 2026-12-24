export class EmailNotSentError extends Error {
  constructor() {
    super('The email could not be sent');
    this.name = 'EmailNotSentError';
  }
}
