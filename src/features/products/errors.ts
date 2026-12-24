export class ProductHasOrdersError extends Error {
  constructor() {
    super('Cannot delete product with existing orders');
    this.name = 'ProductHasOrdersError';
  }
}

export class InvalidProductImageError extends Error {
  constructor() {
    super('The product image is not valid');
    this.name = 'InvalidProductImageError';
  }
}

export class ProductNotFoundError extends Error {
  constructor() {
    super('Product not found');
    this.name = 'ProductNotFoundError';
  }
}

export class ProductStockChangedError extends Error {
  constructor() {
    super('The stock of this product changed while it was being edited');
    this.name = 'ProductStockChangedError';
  }
}

export class ProductBaseRequiredError extends Error {
  constructor() {
    super('A flower essence needs a base');
    this.name = 'ProductBaseRequiredError';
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
