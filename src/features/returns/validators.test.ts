import { describe, expect, test } from 'vitest';

import {
  type CreateReturnRequest,
  createReturnRequestSchema,
  decideReturnRequestSchema,
  returnRequestFormSchema,
} from './validators';

describe('Return validators', () => {
  describe('createReturnRequestSchema', () => {
    const validData: CreateReturnRequest = {
      type: 'RETURN',
      items: [{ orderItemId: 'item-1', quantity: 1 }],
      reason: 'The item arrived damaged',
    };

    test('accepts valid return request', () => {
      const result = createReturnRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('trims reason', () => {
      const result = createReturnRequestSchema.safeParse({
        ...validData,
        reason: '  The item arrived damaged  ',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.reason).toBe('The item arrived damaged');
      }
    });

    test('rejects reason shorter than 5 characters', () => {
      const result = createReturnRequestSchema.safeParse({
        ...validData,
        reason: 'Bad',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('reason');
      }
    });

    test('rejects reason longer than 1000 characters', () => {
      const longReason = 'a'.repeat(1001);
      const result = createReturnRequestSchema.safeParse({
        ...validData,
        reason: longReason,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('reason');
      }
    });

    test('rejects empty reason after trimming', () => {
      const result = createReturnRequestSchema.safeParse({
        ...validData,
        reason: '   ',
      });
      expect(result.success).toBe(false);
    });

    test.each([
      { type: 'REFUND' },
      { items: [] },
      { items: [{ orderItemId: 'item-1', quantity: 0 }] },
      { items: [{ orderItemId: 'item-1', quantity: 1.5 }] },
      {
        items: [
          { orderItemId: 'item-1', quantity: 1 },
          { orderItemId: 'item-1', quantity: 1 },
        ],
      },
    ])('rejects %o', (overrides) => {
      const result = createReturnRequestSchema.safeParse({
        ...validData,
        ...overrides,
      });
      expect(result.success).toBe(false);
    });
  });

  describe('returnRequestFormSchema', () => {
    const parseQuantity = (quantity: string) =>
      returnRequestFormSchema.safeParse({
        type: 'EXCHANGE',
        reason: 'The item arrived damaged',
        items: [{ orderItemId: 'item-1', availableQuantity: 2, quantity }],
      });

    test('reads the units typed by the customer', () => {
      expect(parseQuantity('2').data?.items[0].quantity).toBe(2);
    });

    test.each([
      ['0', ['items']],
      ['3', ['items', 0, 'quantity']],
      ['-1', ['items', 0, 'quantity']],
    ])('rejects %s units', (quantity, path) => {
      expect(parseQuantity(quantity).error?.issues[0].path).toEqual(path);
    });
  });

  describe('decideReturnRequestSchema', () => {
    test('accepts APPROVED status', () => {
      const result = decideReturnRequestSchema.safeParse({
        status: 'APPROVED',
      });
      expect(result.success).toBe(true);
    });

    test('accepts REJECTED status', () => {
      const result = decideReturnRequestSchema.safeParse({
        status: 'REJECTED',
      });
      expect(result.success).toBe(true);
    });

    test('rejects invalid status', () => {
      const result = decideReturnRequestSchema.safeParse({
        status: 'PENDING',
      });
      expect(result.success).toBe(false);
    });
  });
});
