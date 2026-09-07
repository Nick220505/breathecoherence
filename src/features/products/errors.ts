export class ProductHasOrdersError extends Error {
  constructor() {
    super('Cannot delete product with existing orders');
    this.name = 'ProductHasOrdersError';
  }
}

export class ProductNotFoundError extends Error {
  constructor() {
    super('Product not found');
    this.name = 'ProductNotFoundError';
  }
}

export class InsufficientStockError extends Error {
  constructor() {
    super('Insufficient stock to fulfill the order');
    this.name = 'InsufficientStockError';
  }
}
