export class TwoStepSetupRequiredError extends Error {
  constructor() {
    super('Administrators must set up two-step sign-in first');
    this.name = 'TwoStepSetupRequiredError';
  }
}

export class EmailNotSentError extends Error {
  constructor() {
    super('The email could not be sent');
    this.name = 'EmailNotSentError';
  }
}
