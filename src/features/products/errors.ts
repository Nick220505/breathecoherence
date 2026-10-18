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
  constructor(productName?: string, available?: number, requested?: number) {
    super(
      productName && available !== undefined && requested !== undefined
        ? `Insufficient stock for ${productName}. Available: ${available}, Requested: ${requested}`
        : 'Insufficient stock to fulfill the order',
    );
    this.name = 'InsufficientStockError';
  }
}

export class ProductNameAlreadyExistsError extends Error {
  constructor() {
    super('A product with this name already exists');
    this.name = 'ProductNameAlreadyExistsError';
  }
}
