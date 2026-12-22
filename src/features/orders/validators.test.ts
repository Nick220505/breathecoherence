import { describe, expect, test } from 'vitest';

import {
  orderStatusUpdateSchema,
  createReturnRequestSchema,
  decideReturnRequestSchema,
  checkoutSchema,
  paymentIntentRequestSchema,
  physicalOrderRequestSchema,
  type OrderStatusUpdate,
  type CreateReturnRequest,
  type Checkout,
  type PaymentIntentRequest,
  type PhysicalOrderRequest,
} from './validators';

describe('Order Validators', () => {
  describe('orderStatusUpdateSchema', () => {
    const validData: OrderStatusUpdate = {
      status: 'PAID',
    };

    test('accepts valid status updates', () => {
      const result = orderStatusUpdateSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test.each(['PAID', 'SHIPPED', 'CANCELLED'])(
      'accepts %s status',
      (status) => {
        const result = orderStatusUpdateSchema.safeParse({ status });
        expect(result.success).toBe(true);
      },
    );

    test('rejects PENDING status', () => {
      const result = orderStatusUpdateSchema.safeParse({ status: 'PENDING' });
      expect(result.success).toBe(false);
    });

    test('rejects invalid status', () => {
      const result = orderStatusUpdateSchema.safeParse({
        status: 'RETURNED',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('status');
      }
    });
  });

  describe('createReturnRequestSchema', () => {
    const validData: CreateReturnRequest = {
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
        reason: '  The item arrived damaged  ',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.reason).toBe('The item arrived damaged');
      }
    });

    test('rejects reason shorter than 5 characters', () => {
      const result = createReturnRequestSchema.safeParse({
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
        reason: longReason,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('reason');
      }
    });

    test('rejects empty reason after trimming', () => {
      const result = createReturnRequestSchema.safeParse({
        reason: '   ',
      });
      expect(result.success).toBe(false);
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

  describe('checkoutSchema', () => {
    const validData: Checkout = {
      name: 'John Doe',
      email: 'john@example.com',
      address: '123 Main St',
      city: 'New York',
      state: 'NY',
      postalCode: '10001',
    };

    test('accepts valid checkout data', () => {
      const result = checkoutSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts optional orderNotes', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        orderNotes: 'Please leave at door',
      });
      expect(result.success).toBe(true);
    });

    test('rejects name shorter than 2 characters', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        name: 'J',
      });
      expect(result.success).toBe(false);
    });

    test('rejects invalid email', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        email: 'invalid-email',
      });
      expect(result.success).toBe(false);
    });

    test('rejects address shorter than 5 characters', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        address: '123',
      });
      expect(result.success).toBe(false);
    });

    test('rejects city shorter than 2 characters', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        city: 'N',
      });
      expect(result.success).toBe(false);
    });

    test('rejects state shorter than 2 characters', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        state: 'N',
      });
      expect(result.success).toBe(false);
    });

    test('rejects invalid postal code format', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        postalCode: '123',
      });
      expect(result.success).toBe(false);
    });

    test('accepts extended postal code format', () => {
      const result = checkoutSchema.safeParse({
        ...validData,
        postalCode: '10001-1234',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('paymentIntentRequestSchema', () => {
    const validData: PaymentIntentRequest = {
      amountCents: 10_000,
      items: [
        {
          id: 'prod-1',
          name: 'Product 1',
          priceCents: 5_000,
          quantity: 2,
        },
      ],
      shippingDetails: {
        name: 'John Doe',
        email: 'john@example.com',
        address: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
      },
    };

    test('keeps the order notes', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        shippingDetails: {
          ...validData.shippingDetails,
          orderNotes: 'Ring twice',
        },
      });
      expect(result.data?.shippingDetails.orderNotes).toBe('Ring twice');
    });

    test('rejects order notes over the limit', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        shippingDetails: {
          ...validData.shippingDetails,
          orderNotes: 'x'.repeat(1001),
        },
      });
      expect(result.success).toBe(false);
    });

    test('accepts valid payment intent request', () => {
      const result = paymentIntentRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    test('rejects negative amount', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        amountCents: -10_000,
      });
      expect(result.success).toBe(false);
    });

    test('rejects empty items array', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [],
      });
      expect(result.success).toBe(false);
    });

    test('rejects item with non-positive quantity', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 5_000,
            quantity: 0,
          },
        ],
      });
      expect(result.success).toBe(false);
    });

    test('rejects item with negative price', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: -5_000,
            quantity: 2,
          },
        ],
      });
      expect(result.success).toBe(false);
    });

    test('rejects invalid shipping email', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        shippingDetails: {
          ...validData.shippingDetails,
          email: 'invalid-email',
        },
      });
      expect(result.success).toBe(false);
    });

    test('accepts custom blend selection', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 5_000,
            quantity: 2,
            customBlend: {
              base: 'brandy',
              essenceIds: ['essence-1', 'essence-2'],
            },
          },
        ],
      });
      expect(result.success).toBe(true);
    });

    test('rejects custom blend with duplicate essence IDs', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 5_000,
            quantity: 2,
            customBlend: {
              base: 'brandy',
              essenceIds: ['essence-1', 'essence-1'],
            },
          },
        ],
      });
      expect(result.success).toBe(false);
    });

    test('rejects custom blend with less than 2 essences', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 5_000,
            quantity: 2,
            customBlend: {
              base: 'brandy',
              essenceIds: ['essence-1'],
            },
          },
        ],
      });
      expect(result.success).toBe(false);
    });

    test('rejects custom blend with more than 7 essences', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        items: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 5_000,
            quantity: 2,
            customBlend: {
              base: 'brandy',
              essenceIds: ['1', '2', '3', '4', '5', '6', '7', '8'],
            },
          },
        ],
      });
      expect(result.success).toBe(false);
    });
  });

  describe('physicalOrderRequestSchema', () => {
    const validData: PhysicalOrderRequest = {
      items: [
        {
          id: 'prod-1',
          quantity: 2,
        },
      ],
      shippingDetails: {
        name: 'John Doe',
        email: 'john@example.com',
        address: '123 Main St',
        city: 'New York',
        state: 'NY',
        postalCode: '10001',
      },
    };

    test('accepts valid physical order request', () => {
      const result = physicalOrderRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    test('rejects empty items array', () => {
      const result = physicalOrderRequestSchema.safeParse({
        ...validData,
        items: [],
      });
      expect(result.success).toBe(false);
    });

    test('validates shipping details through checkout schema', () => {
      const result = physicalOrderRequestSchema.safeParse({
        ...validData,
        shippingDetails: {
          ...validData.shippingDetails,
          email: 'invalid-email',
        },
      });
      expect(result.success).toBe(false);
    });
  });
});
