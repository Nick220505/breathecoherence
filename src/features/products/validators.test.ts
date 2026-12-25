import { describe, expect, test } from 'vitest';

import {
  customBlendBaseEnum,
  createProductSchema,
  productFormSchema,
  updateProductSchema,
  type CreateProduct,
  type UpdateProduct,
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
      minStock: 5,
      categoryId: 'cat-1',
      image: null,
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
        image:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      });
      expect(result.success).toBe(true);
    });

    test.each([
      '',
      'https://store.public.blob.vercel-storage.com/products/a.webp',
    ])('rejects %j because only a new photo can be sent', (image) => {
      const result = createProductSchema.safeParse({ ...validData, image });

      expect(result.error?.issues[0]?.path).toEqual(['image']);
    });

    test('rejects name shorter than 3 characters', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        name: 'AB',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('name');
      }
    });

    test('rejects description shorter than 10 characters', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        description: 'Short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('description');
      }
    });

    test('rejects negative price', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        priceCents: -10_000,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('priceCents');
      }
    });

    test('rejects negative stock', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        stock: -10,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('stock');
      }
    });

    test('rejects non-integer stock', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        stock: 10.5,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('stock');
      }
    });

    test('rejects a photo with an invalid format', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        image: 'not-a-base64-image',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('image');
      }
    });

    test('rejects a photo that is too large', () => {
      const largeBase64 = 'data:image/png;base64,' + 'a'.repeat(1_400_001);
      const result = createProductSchema.safeParse({
        ...validData,
        image: largeBase64,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('image');
      }
    });

    test('rejects invalid image MIME type', () => {
      const result = createProductSchema.safeParse({
        ...validData,
        image: 'data:image/gif;base64,abc123',
      });
      expect(result.success).toBe(false);
    });

    test('trims the name and rejects one made of spaces', () => {
      const trimmed = createProductSchema.safeParse({
        ...validData,
        name: '  Product 1  ',
      });
      const blank = createProductSchema.safeParse({
        ...validData,
        name: '      ',
      });

      expect(trimmed.data?.name).toBe('Product 1');
      expect(blank.error?.issues[0]?.path).toEqual(['name']);
    });

    test.each([
      ['a name over 255 characters', 'name', 'a'.repeat(256)],
      ['a free product', 'priceCents', 0],
      ['a price above the maximum', 'priceCents', 100_000_000],
      ['a stock above the maximum', 'stock', 1_000_000],
      ['a missing stock', 'stock', undefined],
      ['a negative minimum stock', 'minStock', -1],
      ['a minimum stock with decimals', 'minStock', 1.5],
      ['an svg image', 'image', 'data:image/svg+xml;base64,AAAA'],
    ])('rejects %s', (_, field, value) => {
      const result = createProductSchema.safeParse({
        ...validData,
        [field]: value,
      });

      expect(result.error?.issues[0]?.path).toEqual([field]);
    });
  });

  describe('productFormSchema', () => {
    const validForm = {
      name: 'Product 1',
      description: 'Product description',
      price: '12.5',
      stock: '10',
      minStock: '5',
      categoryId: 'cat-1',
      image: '',
    };

    test('reads the numbers typed in the form', () => {
      const result = productFormSchema.safeParse(validForm);

      expect(result.data).toMatchObject({
        price: 12.5,
        stock: 10,
        minStock: 5,
      });
    });

    test.each([
      ['no photo', '', true],
      ['a new photo', 'data:image/webp;base64,AAAA', true],
      ['the saved photo', 'https://example.com/products/a.webp', true],
      ['a script', 'javascript:alert(1)', false],
    ])('checks a form with %s', (_, image, isValid) => {
      const result = productFormSchema.safeParse({ ...validForm, image });

      expect(result.success).toBe(isValid);
    });

    test.each(['price', 'stock', 'minStock'])(
      'requires %s instead of reading an empty field as zero',
      (field) => {
        const result = productFormSchema.safeParse({
          ...validForm,
          [field]: '',
        });

        expect(result.error?.issues[0]?.path).toEqual([field]);
      },
    );
  });

  describe('updateProductSchema', () => {
    const validData: UpdateProduct = {
      name: 'Updated Product',
      description: 'Updated description',
      priceCents: 15_000,
      minStock: 5,
      stockChange: { from: 10, to: 15 },
      categoryId: 'cat-1',
      image: null,
    };

    test('accepts valid update data', () => {
      const result = updateProductSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('keeps the saved photo when the update does not send one', () => {
      const result = updateProductSchema.safeParse({
        ...validData,
        image: undefined,
      });

      expect(result.success).toBe(true);
      expect(result.data?.image).toBeUndefined();
    });

    test('accepts an update without a stock change', () => {
      const result = updateProductSchema.safeParse({
        ...validData,
        stockChange: undefined,
      });
      expect(result.success).toBe(true);
    });

    test('rejects a new stock below zero', () => {
      const result = updateProductSchema.safeParse({
        ...validData,
        stockChange: { from: 10, to: -1 },
      });
      expect(result.error?.issues[0]?.path).toEqual(['stockChange', 'to']);
    });
  });
});
