import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  handlePaymentIntentFailed,
  handlePaymentIntentSucceeded,
} from './stripe-handlers';
import { orderService } from '@/features/orders/service';
import { OrderNotFoundError } from '@/features/orders/errors';
import { InsufficientStockError } from '@/features/products/errors';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import type Stripe from 'stripe';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service');

const buildOrder = (
  overrides: Partial<OrderWithItemsAndProducts> = {},
): OrderWithItemsAndProducts => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PAID',
  total: 21.25,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  items: [
    {
      id: 'item-1',
      orderId: 'order-1',
      productId: 'product-1',
      productName: 'Tourmaline Pendant',
      productDescription: 'A pendant',
      productImageBase64: null,
      customBlendEssenceIds: null,
      quantity: 1,
      price: 21.25,
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        price: 21.25,
        imageBase64: null,
        categoryId: 'category-1',
      },
    },
  ],
  ...overrides,
});

const buildPaymentIntent = (
  metadata: Record<string, string> = {},
): Stripe.PaymentIntent =>
  ({
    id: 'pi_123',
    metadata,
  }) as Stripe.PaymentIntent;

describe('handlePaymentIntentSucceeded', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.processPayment).mockResolvedValue(buildOrder());
    vi.mocked(orderService.findUniqueWithItems).mockResolvedValue(buildOrder());
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue(
      undefined,
    );
  });

  test('ignores the event when no orderId is present', async () => {
    const result = await handlePaymentIntentSucceeded(buildPaymentIntent());

    expect(result).toBe(false);
    expect(orderService.processPayment).not.toHaveBeenCalled();
  });

  test('processes the payment exactly once', async () => {
    const result = await handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(true);
    expect(orderService.processPayment).toHaveBeenCalledTimes(1);
    expect(orderService.processPayment).toHaveBeenCalledWith('order-1');
  });

  test('sends the confirmation email when a customer email is provided', async () => {
    await handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerName: 'John Doe',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerName: 'John Doe',
        items: [{ name: 'Tourmaline Pendant', price: 21.25, quantity: 1 }],
        total: 21.25,
      }),
    );
  });

  test('falls back to a generic customer name', async () => {
    await handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({ customerName: 'Valued Customer' }),
    );
  });

  test('includes the shipping address when all address fields are present', async () => {
    await handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerAddress: '1 Main St',
        customerCity: 'Springfield',
        customerState: 'IL',
        customerZipCode: '62701',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        shippingAddress: {
          address: '1 Main St',
          city: 'Springfield',
          state: 'IL',
          zipCode: '62701',
        },
      }),
    );
  });

  test('omits the shipping address when any address field is missing', async () => {
    await handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerAddress: '1 Main St',
        customerCity: 'Springfield',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({ shippingAddress: undefined }),
    );
  });

  test('does not send an email when no customer email is provided', async () => {
    await handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
  });

  test('returns false when the order is missing', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new OrderNotFoundError(),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const result = await handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'missing' }),
    );

    expect(result).toBe(false);
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('handles insufficient stock without sending a confirmation email', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new InsufficientStockError(),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const result = await handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
      }),
    );

    expect(result).toBe(false);
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Insufficient stock'),
    );
    consoleErrorSpy.mockRestore();
  });

  test('returns false on an unexpected error', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new Error('Database exploded'),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    expect(
      await handlePaymentIntentSucceeded(
        buildPaymentIntent({ orderId: 'order-1' }),
      ),
    ).toBe(false);

    consoleErrorSpy.mockRestore();
  });
});

describe('handlePaymentIntentFailed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.updateOrderStatus).mockResolvedValue(
      buildOrder({ status: 'PENDING' }),
    );
  });

  test('reverts the order to PENDING', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await handlePaymentIntentFailed(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(true);
    expect(orderService.updateOrderStatus).toHaveBeenCalledWith(
      'order-1',
      'PENDING',
    );
    logSpy.mockRestore();
  });

  test('does nothing when no orderId is present', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const result = await handlePaymentIntentFailed(buildPaymentIntent());

    expect(result).toBe(false);
    expect(orderService.updateOrderStatus).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('returns false when the status update fails', async () => {
    vi.mocked(orderService.updateOrderStatus).mockRejectedValue(
      new Error('Database exploded'),
    );
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const result = await handlePaymentIntentFailed(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(false);
    logSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });
});
