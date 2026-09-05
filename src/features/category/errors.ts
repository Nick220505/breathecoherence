export class CategoryHasProductsError extends Error {
  constructor() {
    super('Cannot delete category with existing products');
    this.name = 'CategoryHasProductsError';
  }
}
