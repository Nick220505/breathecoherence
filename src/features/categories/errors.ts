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

export class CategoryNameAlreadyExistsError extends Error {
  constructor() {
    super('A category with this name already exists');
    this.name = 'CategoryNameAlreadyExistsError';
  }
}
