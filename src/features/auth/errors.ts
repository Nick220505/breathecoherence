export class UserExistsError extends Error {
  constructor() {
    super('User already exists');
    this.name = 'UserExistsError';
  }
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('Invalid email or password');
    this.name = 'InvalidCredentialsError';
  }
}

export class EmailNotVerifiedError extends Error {
  constructor() {
    super('Please verify your email address before logging in');
    this.name = 'EmailNotVerifiedError';
  }
}

export class InvalidVerificationError extends Error {
  constructor() {
    super('Invalid or expired verification code');
    this.name = 'InvalidVerificationError';
  }
}

export class EmailSendFailedError extends Error {
  constructor() {
    super('Failed to send verification email');
    this.name = 'EmailSendFailedError';
  }
}
