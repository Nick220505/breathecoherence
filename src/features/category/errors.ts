export class CategoryHasProductsError extends Error {
  constructor() {
    super('Cannot delete category with existing products');
    this.name = 'CategoryHasProductsError';
  }
}

export class CategoryNotFoundError extends Error {
  constructor() {
    super('Category not found');
    this.name = 'CategoryNotFoundError';
  }
}
