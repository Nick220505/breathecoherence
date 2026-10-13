export class ChatProcessingError extends Error {
  constructor() {
    super('Failed to process chat message');
    this.name = 'ChatProcessingError';
  }
}

export class ProductFetchError extends Error {
  constructor() {
    super('Failed to fetch product information for chat context');
    this.name = 'ProductFetchError';
  }
}
