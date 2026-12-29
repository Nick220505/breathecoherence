export class TwoStepSetupRequiredError extends Error {
  constructor() {
    super('Administrators must set up two-step sign-in first');
    this.name = 'TwoStepSetupRequiredError';
  }
}

export class PasswordConfirmationRequiredError extends Error {
  constructor() {
    super('Confirm your password to make this change');
    this.name = 'PasswordConfirmationRequiredError';
  }
}

export class IncorrectPasswordError extends Error {
  constructor() {
    super('The password is not correct');
    this.name = 'IncorrectPasswordError';
  }
}

export class EmailNotSentError extends Error {
  constructor() {
    super('The email could not be sent');
    this.name = 'EmailNotSentError';
  }
}
