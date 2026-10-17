import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  InvalidWebhookSignatureError,
  PaymentAccessDeniedError,
  PaymentOrderNotFoundError,
} from './errors';
import { paymentService } from './service';
import { orderService } from '@/features/orders/service';
import {
  InvalidOrderTransitionError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { InsufficientStockError } from '@/features/products/errors';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import type Stripe from 'stripe';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service');
const mockRetrieve = vi.hoisted(() => vi.fn());
const mockConstructEvent = vi.hoisted(() => vi.fn());

vi.mock('@/lib/stripe', () => ({
  stripe: {
    paymentIntents: { retrieve: mockRetrieve },
    webhooks: { constructEvent: mockConstructEvent },
  },
}));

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
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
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
): Stripe.PaymentIntent => ({
  id: 'pi_123',
  object: 'payment_intent',
  amount: 1000,
  amount_capturable: 0,
  amount_received: 1000,
  application: null,
  application_fee_amount: null,
  automatic_payment_methods: {
    enabled: true,
    allow_redirects: 'never',
  },
  canceled_at: null,
  cancellation_reason: null,
  capture_method: 'automatic',
  client_secret: 'secret',
  confirmation_method: 'automatic',
  created: Math.floor(Date.now() / 1000),
  currency: 'usd',
  customer: null,
  description: null,
  last_payment_error: null,
  latest_charge: null,
  livemode: false,
  metadata,
  next_action: null,
  on_behalf_of: null,
  payment_method: null,
  payment_method_configuration_details: null,
  payment_method_options: {},
  payment_method_types: [],
  payment_record: null,
  processing: null,
  receipt_email: null,
  review: null,
  setup_future_usage: null,
  shipping: null,
  source: null,
  statement_descriptor: null,
  statement_descriptor_suffix: null,
  status: 'succeeded',
  transfer_data: null,
  transfer_group: null,
  allowed_payment_method_types: null,
  customer_account: null,
  excluded_payment_method_types: null,
  managed_payments: null,
});

describe('paymentService.handlePaymentIntentSucceeded', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.processPayment).mockResolvedValue(buildOrder());
    vi.mocked(orderService.getById).mockResolvedValue(buildOrder());
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue(
      undefined,
    );
  });

  test('ignores the event when no orderId is present', async () => {
    const result =
      await paymentService.handlePaymentIntentSucceeded(buildPaymentIntent());

    expect(result).toBe(false);
    expect(orderService.processPayment).not.toHaveBeenCalled();
  });

  test('processes the payment exactly once', async () => {
    const result = await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(true);
    expect(orderService.processPayment).toHaveBeenCalledTimes(1);
    expect(orderService.processPayment).toHaveBeenCalledWith('order-1');
  });

  test('sends the confirmation email when a customer email is provided', async () => {
    await paymentService.handlePaymentIntentSucceeded(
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
    await paymentService.handlePaymentIntentSucceeded(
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
    await paymentService.handlePaymentIntentSucceeded(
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
    await paymentService.handlePaymentIntentSucceeded(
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
    await paymentService.handlePaymentIntentSucceeded(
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

    const result = await paymentService.handlePaymentIntentSucceeded(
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

    const result = await paymentService.handlePaymentIntentSucceeded(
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

  test('rethrows unexpected errors so Stripe retries the event', async () => {
    vi.mocked(orderService.processPayment).mockRejectedValue(
      new Error('Database exploded'),
    );

    await expect(
      paymentService.handlePaymentIntentSucceeded(
        buildPaymentIntent({ orderId: 'order-1' }),
      ),
    ).rejects.toThrow('Database exploded');
  });
});

describe('paymentService.handlePaymentIntentFailed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.updateStatus).mockResolvedValue(
      buildOrder({ status: 'PENDING' }),
    );
  });

  test('reverts the order to PENDING', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    const result = await paymentService.handlePaymentIntentFailed(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(true);
    expect(orderService.updateStatus).toHaveBeenCalledWith('order-1', {
      status: 'PENDING',
    });
    logSpy.mockRestore();
  });

  test('returns false when the order already left the PENDING status', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    vi.mocked(orderService.updateStatus).mockRejectedValue(
      new InvalidOrderTransitionError(),
    );

    const result = await paymentService.handlePaymentIntentFailed(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(result).toBe(false);
    expect(orderService.updateStatus).toHaveBeenCalledWith('order-1', {
      status: 'PENDING',
    });
    consoleErrorSpy.mockRestore();
  });

  test('does nothing when no orderId is present', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const result =
      await paymentService.handlePaymentIntentFailed(buildPaymentIntent());

    expect(result).toBe(false);
    expect(orderService.updateStatus).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('rethrows when the status update fails so Stripe retries the event', async () => {
    vi.mocked(orderService.updateStatus).mockRejectedValue(
      new Error('Database exploded'),
    );

    await expect(
      paymentService.handlePaymentIntentFailed(
        buildPaymentIntent({ orderId: 'order-1' }),
      ),
    ).rejects.toThrow('Database exploded');
  });
});

describe('paymentService.getPaymentDetails', () => {
  const owner: { id: string; role: 'USER' | 'EMPLOYEE' | 'ADMIN' } = {
    id: 'user-1',
    role: 'USER',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      metadata: { orderId: 'order-1', userId: 'user-1' },
    });
    vi.mocked(orderService.processPayment).mockResolvedValue(buildOrder());
  });

  test('returns details and processes a succeeded payment for the owner', async () => {
    const paymentDetails = await paymentService.getPaymentDetails(
      'pi_123',
      owner,
    );

    expect(paymentDetails).toEqual({
      paymentIntentId: 'pi_123',
      orderId: 'order-1',
      status: 'succeeded',
      amount: 21.25,
    });
    expect(orderService.processPayment).toHaveBeenCalledWith('order-1');
  });

  test('does not process the payment when the intent has not succeeded', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'processing',
      amount: 2125,
      metadata: { orderId: 'order-1', userId: 'user-1' },
    });

    await paymentService.getPaymentDetails('pi_123', owner);

    expect(orderService.processPayment).not.toHaveBeenCalled();
  });

  test('denies a non-admin who does not own the payment', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      metadata: { orderId: 'order-1', userId: 'someone-else' },
    });

    await expect(
      paymentService.getPaymentDetails('pi_123', owner),
    ).rejects.toThrow(PaymentAccessDeniedError);
    expect(orderService.processPayment).not.toHaveBeenCalled();
  });

  test('denies a non-admin when the payment has no owner', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      metadata: { orderId: 'order-1' },
    });

    await expect(
      paymentService.getPaymentDetails('pi_123', owner),
    ).rejects.toThrow(PaymentAccessDeniedError);
  });

  test('allows an admin to access another user payment', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      metadata: { orderId: 'order-1', userId: 'someone-else' },
    });

    const paymentDetails = await paymentService.getPaymentDetails('pi_123', {
      id: 'admin-1',
      role: 'ADMIN',
    });

    expect(paymentDetails.orderId).toBe('order-1');
  });

  test('throws when the payment has no order reference', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      metadata: { userId: 'user-1' },
    });

    await expect(
      paymentService.getPaymentDetails('pi_123', owner),
    ).rejects.toThrow(PaymentOrderNotFoundError);
  });
});

describe('paymentService.processWebhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.processPayment).mockResolvedValue(buildOrder());
    vi.mocked(orderService.getById).mockResolvedValue(buildOrder());
    vi.mocked(orderService.updateStatus).mockResolvedValue(
      buildOrder({ status: 'PENDING' }),
    );
  });

  test('throws InvalidWebhookSignatureError when verification fails', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('No signatures found matching the expected signature');
    });
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await expect(
      paymentService.processWebhook('{}', 'bad-signature'),
    ).rejects.toThrow(InvalidWebhookSignatureError);
    expect(orderService.processPayment).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  test('processes payment_intent.succeeded events', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: { object: buildPaymentIntent({ orderId: 'order-1' }) },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.processPayment).toHaveBeenCalledWith('order-1');
    expect(orderService.updateStatus).not.toHaveBeenCalled();
  });

  test('processes payment_intent.payment_failed events', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.payment_failed',
      data: { object: buildPaymentIntent({ orderId: 'order-1' }) },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.updateStatus).toHaveBeenCalledWith('order-1', {
      status: 'PENDING',
    });
    expect(orderService.processPayment).not.toHaveBeenCalled();
  });

  test('ignores unrelated event types', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'charge.refunded',
      data: { object: {} },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.processPayment).not.toHaveBeenCalled();
    expect(orderService.updateStatus).not.toHaveBeenCalled();
  });
});
