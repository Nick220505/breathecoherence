export class ChatProcessingError extends Error {
  constructor() {
    super('Failed to process chat message');
    this.name = 'ChatProcessingError';
  }
}

export class ChatVisitorLimitError extends Error {
  constructor() {
    super('Too many chat messages in one hour');
    this.name = 'ChatVisitorLimitError';
  }
}

export class ChatVisitorDailyLimitError extends Error {
  constructor() {
    super('Too many chat messages in one day');
    this.name = 'ChatVisitorDailyLimitError';
  }
}

export class ChatDailyLimitError extends Error {
  constructor() {
    super('The chat reached its daily message limit');
    this.name = 'ChatDailyLimitError';
  }
}

export class ProductFetchError extends Error {
  constructor() {
    super('Failed to fetch product information for chat context');
    this.name = 'ProductFetchError';
  }
}
