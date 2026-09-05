export class ProductHasOrdersError extends Error {
  constructor() {
    super('Cannot delete product with existing orders');
    this.name = 'ProductHasOrdersError';
  }
}
