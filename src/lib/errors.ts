export class RecordNotFoundError extends Error {
  constructor() {
    super('Record not found');
    this.name = 'RecordNotFoundError';
  }
}

export class UniqueConstraintViolationError extends Error {
  constructor() {
    super('A record with this value already exists');
    this.name = 'UniqueConstraintViolationError';
  }
}

export class ForeignKeyConstraintViolationError extends Error {
  constructor() {
    super('Related record not found');
    this.name = 'ForeignKeyConstraintViolationError';
  }
}

export class DatabaseError extends Error {
  constructor() {
    super('Database error occurred');
    this.name = 'DatabaseError';
  }
}

export class UnauthorizedError extends Error {
  constructor() {
    super('Unauthorized');
    this.name = 'UnauthorizedError';
  }
}

export class InternalServerError extends Error {
  constructor() {
    super('Something went wrong');
    this.name = 'InternalServerError';
  }
}
