import { describe, expect, test } from 'vitest';

import {
  orderStatusUpdateSchema,
  createReturnRequestSchema,
  decideReturnRequestSchema,
  checkoutSchema,
  paymentIntentRequestSchema,
  checkoutRequestSchema,
  type OrderStatusUpdate,
  type CreateReturnRequest,
  returnRequestFormSchema,
  type Checkout,
  type PaymentIntentRequest,
  type CheckoutRequest,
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

    test.each(['', 'N', 'ZZ', 'fl', 'Florida'])(
      'rejects %o as a state',
      (state) => {
        const result = checkoutSchema.safeParse({ ...validData, state });
        expect(result.success).toBe(false);
      },
    );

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
      totalCents: 10_000,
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

    test('rejects a state that does not exist', () => {
      const result = paymentIntentRequestSchema.safeParse({
        ...validData,
        shippingDetails: { ...validData.shippingDetails, state: 'ZZ' },
      });
      expect(result.success).toBe(false);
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
        totalCents: -10_000,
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
            quantity: 0,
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

  describe('checkoutRequestSchema', () => {
    const validData: CheckoutRequest = {
      totalCents: 10_600,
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

    test('accepts a valid request', () => {
      const result = checkoutRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    test('rejects empty items array', () => {
      const result = checkoutRequestSchema.safeParse({
        ...validData,
        items: [],
      });
      expect(result.success).toBe(false);
    });

    test('rejects a request without the total the customer saw', () => {
      const result = checkoutRequestSchema.safeParse({
        ...validData,
        totalCents: undefined,
      });
      expect(result.success).toBe(false);
    });

    test('validates shipping details through checkout schema', () => {
      const result = checkoutRequestSchema.safeParse({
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
