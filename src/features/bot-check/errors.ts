export class BotDetectedError extends Error {
  constructor() {
    super('We could not confirm that a person sent this request');
    this.name = 'BotDetectedError';
  }
}
