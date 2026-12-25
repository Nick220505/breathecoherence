import { describe, expect, test } from 'vitest';

import { categorySchema, type CategoryInput } from './validators';

describe('Category Validators', () => {
  describe('categorySchema', () => {
    const validData: CategoryInput = {
      name: 'Electronics',
      description: 'Electronic devices and accessories',
    };

    test('accepts valid category data', () => {
      const result = categorySchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('trims the texts and rejects a name over 255 characters', () => {
      const trimmed = categorySchema.safeParse({
        ...validData,
        name: '  Electronics ',
      });
      const long = categorySchema.safeParse({
        ...validData,
        name: 'a'.repeat(256),
      });

      expect(trimmed.data?.name).toBe('Electronics');
      expect(long.error?.issues[0].path).toEqual(['name']);
    });

    test('rejects name shorter than 3 characters', () => {
      const result = categorySchema.safeParse({
        ...validData,
        name: 'AB',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects description shorter than 10 characters', () => {
      const result = categorySchema.safeParse({
        ...validData,
        description: 'Short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('description');
      }
    });

    test('rejects empty name', () => {
      const result = categorySchema.safeParse({
        ...validData,
        name: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('name');
      }
    });

    test('rejects empty description', () => {
      const result = categorySchema.safeParse({
        ...validData,
        description: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('description');
      }
    });
  });
});
