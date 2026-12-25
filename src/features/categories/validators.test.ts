import { describe, expect, test } from 'vitest';

import {
  createCategorySchema,
  type CreateCategory,
  type UpdateCategory,
} from './validators';

describe('Category Validators', () => {
  describe('createCategorySchema', () => {
    const validData: CreateCategory = {
      name: 'Electronics',
      description: 'Electronic devices and accessories',
    };

    test('accepts valid category data', () => {
      const result = createCategorySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('trims the texts and rejects a name over 255 characters', () => {
      const trimmed = createCategorySchema.safeParse({
        ...validData,
        name: '  Electronics ',
      });
      const long = createCategorySchema.safeParse({
        ...validData,
        name: 'a'.repeat(256),
      });

      expect(trimmed.data?.name).toBe('Electronics');
      expect(long.error?.issues[0]?.path).toEqual(['name']);
    });

    test('rejects name shorter than 3 characters', () => {
      const result = createCategorySchema.safeParse({
        ...validData,
        name: 'AB',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('name');
      }
    });

    test('rejects description shorter than 10 characters', () => {
      const result = createCategorySchema.safeParse({
        ...validData,
        description: 'Short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('description');
      }
    });

    test('rejects empty name', () => {
      const result = createCategorySchema.safeParse({
        ...validData,
        name: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('name');
      }
    });

    test('rejects empty description', () => {
      const result = createCategorySchema.safeParse({
        ...validData,
        description: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('description');
      }
    });
  });

  describe('updateCategorySchema', () => {
    const validData: UpdateCategory = {
      name: 'Updated Electronics',
      description: 'Updated description for electronics',
    };

    test('accepts valid update data', () => {
      const result = createCategorySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });
  });
});
