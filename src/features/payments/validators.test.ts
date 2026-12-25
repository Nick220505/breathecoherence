import { describe, expect, test } from 'vitest';

import { paymentIntentMetadataSchema } from './validators';

describe('Payment Validators', () => {
  describe('paymentIntentMetadataSchema', () => {
    const validData = {
      orderId: 'order-123',
      userId: 'user-123',
      customerEmail: 'customer@example.com',
      customerName: 'John Doe',
      customerAddress: '123 Main St',
      customerCity: 'New York',
      customerState: 'NY',
      customerZipCode: '10001',
    };

    test('accepts valid payment intent metadata', () => {
      const result = paymentIntentMetadataSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts metadata with only required fields', () => {
      const minimalData = {
        orderId: 'order-123',
      };
      const result = paymentIntentMetadataSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(minimalData);
      }
    });

    test('rejects empty orderId', () => {
      const result = paymentIntentMetadataSchema.safeParse({
        ...validData,
        orderId: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('orderId');
      }
    });

    test('rejects missing orderId', () => {
      const result = paymentIntentMetadataSchema.safeParse({
        userId: 'user-123',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('orderId');
      }
    });

    test('allows all optional fields to be omitted', () => {
      const result = paymentIntentMetadataSchema.safeParse({
        orderId: 'order-123',
      });
      expect(result.success).toBe(true);
    });

    test('allows partial optional fields', () => {
      const result = paymentIntentMetadataSchema.safeParse({
        orderId: 'order-123',
        customerEmail: 'customer@example.com',
        customerName: 'John Doe',
      });
      expect(result.success).toBe(true);
    });
  });
});
