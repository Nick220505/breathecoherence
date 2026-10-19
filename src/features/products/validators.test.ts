import { describe, expect, test } from 'vitest';

import {
  customBlendBaseEnum,
  createProductSchema,
  updateProductSchema,
  productSummarySchema,
  type CreateProduct,
  type UpdateProduct,
  type ProductSummary,
} from './validators';

describe('Product Validators', () => {
  describe('customBlendBaseEnum', () => {
    test('accepts valid base values', () => {
      const result = customBlendBaseEnum.safeParse('brandy');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBe('brandy');
      }
    });

    test('accepts water as base', () => {
      const result = customBlendBaseEnum.safeParse('water');
      expect(result.success).toBe(true);
    });

    test('rejects invalid base value', () => {
      const result = customBlendBaseEnum.safeParse('vodka');
      expect(result.success).toBe(false);
    });
  });

  describe('createProductSchema', () => {
    const validData: CreateProduct = {
      name: 'Product 1',
      description: 'Product description',
      priceCents: 10_000,
      stock: 10,
      categoryId: 'cat-1',
      imageBase64: null,
    };

    test('accepts valid product data', () => {
      const result = createProductSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts product with base64 image', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        imageBase64:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      });
      expect(result.success).toBe(true);
    });

    test('accepts empty string for imageBase64', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        imageBase64: '',
      });
      expect(result.success).toBe(true);
    });

    test('rejects name shorter than 3 characters', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        name: 'AB',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects description shorter than 10 characters', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        description: 'Short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('description');
      }
    });

    test('rejects negative price', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        priceCents: -10_000,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('priceCents');
      }
    });

    test('rejects negative stock', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        stock: -10,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('stock');
      }
    });

    test('rejects non-integer stock', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        stock: 10.5,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('stock');
      }
    });

    test('rejects invalid imageBase64 format', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        imageBase64: 'not-a-base64-image',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('imageBase64');
      }
    });

    test('rejects imageBase64 that is too large', () => {
      const largeBase64 = 'data:image/png;base64,' + 'a'.repeat(1_400_001);
      const result = createProductSchema.safeParse({
        ...validData,
        imageBase64: largeBase64,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('imageBase64');
      }
    });

    test('rejects invalid image MIME type', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        imageBase64: 'data:image/gif;base64,abc123',
      });
      expect(result.success).toBe(false);
    });

    test('coerces string stock to a number', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        stock: '10',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(typeof result.data.priceCents).toBe('number');
        expect(typeof result.data.stock).toBe('number');
      }
    });
  });

  describe('updateProductSchema', () => {
    const validData: UpdateProduct = {
      name: 'Updated Product',
      description: 'Updated description',
      priceCents: 15_000,
      stock: 15,
      categoryId: 'cat-1',
      imageBase64: null,
    };

    test('accepts valid update data', () => {
      const result = updateProductSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });
  });

  describe('productSummarySchema', () => {
    const validData: ProductSummary = {
      id: 'prod-1',
      name: 'Product 1',
      priceCents: 10_000,
      imageBase64: null,
      category: { name: 'Electronics' },
    };

    test('accepts valid product summary', () => {
      const result = productSummarySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts product summary without category', () => {
      const result = productSummarySchema.safeParse({
        id: 'prod-1',
        name: 'Product 1',
        priceCents: 10_000,
        imageBase64: null,
      });
      expect(result.success).toBe(true);
    });

    test('rejects missing id', () => {
      const result = productSummarySchema.safeParse({
        name: 'Product 1',
        priceCents: 10_000,
        imageBase64: null,
      });
      expect(result.success).toBe(false);
    });

    test('rejects missing name', () => {
      const result = productSummarySchema.safeParse({
        id: 'prod-1',
        priceCents: 10_000,
        imageBase64: null,
      });
      expect(result.success).toBe(false);
    });

    test('rejects missing price', () => {
      const result = productSummarySchema.safeParse({
        id: 'prod-1',
        name: 'Product 1',
        imageBase64: null,
      });
      expect(result.success).toBe(false);
    });
  });
});
