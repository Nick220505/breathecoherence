import type Stripe from 'stripe';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  OrderEmailSendFailedError,
  OrderNotFoundError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { OrderWithItemsAndProducts } from '@/features/orders/types';
import { InsufficientStockError } from '@/features/products/errors';
import { refundService } from '@/features/refunds/service';
import { userService } from '@/features/users/service';
import { PayPalApiError } from '@/lib/paypal/errors';

import {
  InvalidWebhookSignatureError,
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
  PayPalCaptureFailedError,
  PayPalPaymentDeclinedError,
  PayPalWebhookIdMissingError,
  StripeWebhookSecretMissingError,
} from './errors';
import { paymentRepository } from './repository';
import type { Payment } from './schema';
import { paymentService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('@/features/orders/service');
vi.mock('@/features/refunds/service', () => ({
  refundService: { recordPayPalRefund: vi.fn(), recordStripeRefund: vi.fn() },
}));
vi.mock('@/features/users/service', () => ({
  userService: { getLocale: vi.fn() },
}));
vi.mock('./repository', () => ({
  paymentRepository: { create: vi.fn(), findByProviderPaymentId: vi.fn() },
}));
const mockRetrieve = vi.hoisted(() => vi.fn());
const mockList = vi.hoisted(() => vi.fn());
const mockCancel = vi.hoisted(() => vi.fn());
const mockConstructEvent = vi.hoisted(() => vi.fn());
const mockPayPalGetOrder = vi.hoisted(() => vi.fn());
const mockPayPalCaptureOrder = vi.hoisted(() => vi.fn());
const mockIsWebhookAuthentic = vi.hoisted(() => vi.fn());

vi.mock('@/lib/stripe', () => ({
  stripe: {
    paymentIntents: {
      retrieve: mockRetrieve,
      list: mockList,
      cancel: mockCancel,
    },
    webhooks: { constructEvent: mockConstructEvent },
  },
}));
vi.mock('@/lib/paypal', () => ({
  paypal: {
    getOrder: mockPayPalGetOrder,
    captureOrder: mockPayPalCaptureOrder,
    isWebhookAuthentic: mockIsWebhookAuthentic,
  },
}));

const buildOrder = (
  overrides: Partial<OrderWithItemsAndProducts> = {},
): OrderWithItemsAndProducts => ({
  id: 'order-1',
  userId: 'user-1',
  status: 'PAID',
  totalCents: 2125,
  stateTaxCents: null,
  countyTaxCents: null,
  taxCounty: null,
  paymentMethod: null,
  paypalOrderId: null,
  customerName: null,
  customerEmail: null,
  shippingAddress: null,
  shippingCity: null,
  shippingState: null,
  shippingZipCode: null,
  notes: null,
  reservedUntil: null,
  paidWithoutStockAt: null,
  confirmationEmailSentAt: null,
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
      base: null,
      quantity: 1,
      priceCents: 2125,
      taxCents: null,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
      product: {
        id: 'product-1',
        name: 'Tourmaline Pendant',
        description: 'A pendant',
        priceCents: 2125,
        imageUrl: null,
        categoryId: 'category-1',
      },
    },
  ],
  ...overrides,
});

const storedPayment: Payment = {
  id: 'payment-1',
  orderId: 'order-1',
  provider: 'PAYPAL',
  providerPaymentId: 'capture-1',
  amountCents: 2125,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

const storedDeliveryDetails = {
  customerName: 'Stored Customer',
  customerEmail: 'stored@example.com',
  shippingAddress: '9 Updated Avenue',
  shippingCity: 'Austin',
  shippingState: 'TX',
  shippingZipCode: '78701',
};

const storedRecipient = {
  customerName: 'Stored Customer',
  customerEmail: 'stored@example.com',
  shippingAddress: {
    address: '9 Updated Avenue',
    city: 'Austin',
    state: 'TX',
    zipCode: '78701',
  },
};

const buildPaymentIntent = (
  metadata: Record<string, string> = {},
): Stripe.PaymentIntent => ({
  id: 'pi_123',
  object: 'payment_intent',
  amount: 2125,
  amount_capturable: 0,
  amount_received: 2125,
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
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(),
    );
    vi.mocked(orderService.getById).mockResolvedValue(buildOrder());
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue(
      undefined,
    );
  });

  test('ignores the event when no orderId is present', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded(buildPaymentIntent());

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Invalid metadata on payment intent pi_123',
    );
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });

  test('processes the payment exactly once', async () => {
    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(orderService.confirmOnlinePayment).toHaveBeenCalledTimes(1);
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
  });

  test('saves the payment before confirming the order, so it can be refunded', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new InsufficientStockError(),
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(paymentRepository.create).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      provider: 'STRIPE',
      providerPaymentId: 'pi_123',
      amountCents: 2125,
    });
  });

  test.each<Partial<Stripe.PaymentIntent>>([
    { amount_received: 2124 },
    { currency: 'eur' },
  ])('does not confirm the order when the payment is %o', async (change) => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded({
      ...buildPaymentIntent({ orderId: 'order-1' }),
      ...change,
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Card payment pi_123 does not match the total of order order-1; manual review required.',
    );
    expect(paymentRepository.create).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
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
      }),
    );
  });

  test('emails the details stored on the order instead of the first ones sent to Stripe', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(storedDeliveryDetails),
    );

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerName: 'John Doe',
        customerAddress: '1 Main St',
        customerCity: 'Springfield',
        customerState: 'IL',
        customerZipCode: '62701',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining(storedRecipient),
    );
  });

  test.each([
    ['es', 'es'],
    ['fr', 'en'],
    [undefined, 'en'],
  ])(
    'emails a payment made with the locale %s in %s',
    async (metadataLocale, emailLocale) => {
      await paymentService.handlePaymentIntentSucceeded(
        buildPaymentIntent({
          orderId: 'order-1',
          customerEmail: 'john@example.com',
          ...(metadataLocale && { locale: metadataLocale }),
        }),
      );

      expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
        expect.objectContaining({ locale: emailLocale }),
      );
    },
  );

  test('leaves the customer name empty when it is unknown', async () => {
    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({ customerName: undefined }),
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
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Manual review required'),
    );
    consoleErrorSpy.mockRestore();
  });

  test('does not confirm an order that was cancelled', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder({ ...storedDeliveryDetails, status: 'CANCELLED' }),
    );

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
  });

  test('lets Stripe retry the event when the email fails', async () => {
    vi.mocked(orderService.sendOrderConfirmationEmail).mockRejectedValue(
      new OrderEmailSendFailedError(),
    );

    await expect(
      paymentService.handlePaymentIntentSucceeded(
        buildPaymentIntent({
          orderId: 'order-1',
          customerEmail: 'john@example.com',
        }),
      ),
    ).rejects.toThrow(OrderEmailSendFailedError);
  });

  test('treats a missing order as terminal and skips the email', async () => {
    vi.mocked(orderService.getById).mockRejectedValue(new OrderNotFoundError());
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({ orderId: 'missing' }),
    );

    expect(paymentRepository.create).not.toHaveBeenCalled();
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('missing order'),
    );
    consoleErrorSpy.mockRestore();
  });

  test('handles insufficient stock without sending a confirmation email', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new InsufficientStockError(),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentSucceeded(
      buildPaymentIntent({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
      }),
    );

    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Manual refund review required'),
    );
    consoleErrorSpy.mockRestore();
  });

  test('rethrows unexpected errors so Stripe retries the event', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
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
  });

  test('does not modify order state on a failed payment event', async () => {
    await paymentService.handlePaymentIntentFailed(
      buildPaymentIntent({ orderId: 'order-1' }),
    );

    expect(orderService.updateStatus).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.getById).not.toHaveBeenCalled();
  });

  test('logs invalid metadata without touching the order state', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await paymentService.handlePaymentIntentFailed(buildPaymentIntent());

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Invalid metadata on payment intent pi_123',
    );
    expect(orderService.updateStatus).not.toHaveBeenCalled();
    consoleErrorSpy.mockRestore();
  });
});

describe('paymentService.getPaymentDetails', () => {
  const owner = { id: 'user-1', role: 'USER' as const };

  beforeEach(() => {
    vi.clearAllMocks();
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2253,
      metadata: { orderId: 'order-1', userId: 'user-1' },
    });
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ status: 'PENDING', totalCents: 2253 }),
    );
  });

  test('reads a paid order without confirming it or sending its email', async () => {
    const paymentDetails = await paymentService.getPaymentDetails(
      'pi_123',
      owner,
    );

    expect(paymentDetails).toMatchObject({
      paymentIntentId: 'pi_123',
      status: 'succeeded',
      receipt: { orderId: 'order-1', status: 'PENDING', totalCents: 2253 },
    });
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(paymentRepository.create).not.toHaveBeenCalled();
  });

  test('denies a customer who does not own the payment', async () => {
    await expect(
      paymentService.getPaymentDetails('pi_123', { ...owner, id: 'user-2' }),
    ).rejects.toThrow(PaymentAccessDeniedError);
    expect(orderService.getById).not.toHaveBeenCalled();
  });
});

describe('paymentService.confirmCardPayment', () => {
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
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1', userId: 'user-1' },
    });
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(storedDeliveryDetails),
    );
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ confirmationEmailSentAt: new Date() }),
    );
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue();
  });

  test('returns details and processes a succeeded payment for the owner', async () => {
    const paymentDetails = await paymentService.confirmCardPayment(
      'pi_123',
      owner,
    );

    expect(paymentDetails).toEqual({
      paymentIntentId: 'pi_123',
      status: 'succeeded',
      receipt: {
        orderId: 'order-1',
        status: 'PAID',
        subtotalCents: 2125,
        taxCents: 0,
        totalCents: 2125,
        isConfirmationEmailSent: true,
      },
    });
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
  });

  test('sends the confirmation email without waiting for the webhook', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1', userId: 'user-1', locale: 'es' },
    });

    await paymentService.confirmCardPayment('pi_123', owner);

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith({
      orderId: 'order-1',
      ...storedRecipient,
      locale: 'es',
    });
  });

  test('shows the receipt and does not claim the email when it fails', async () => {
    vi.mocked(orderService.sendOrderConfirmationEmail).mockRejectedValue(
      new OrderEmailSendFailedError(),
    );
    vi.mocked(orderService.getById).mockResolvedValue(buildOrder());
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const { receipt } = await paymentService.confirmCardPayment(
      'pi_123',
      owner,
    );

    expect(receipt).toMatchObject({
      status: 'PAID',
      isConfirmationEmailSent: false,
    });
    consoleErrorSpy.mockRestore();
  });

  test('does not process the payment when the intent has not succeeded', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'processing',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1', userId: 'user-1' },
    });

    await paymentService.confirmCardPayment('pi_123', owner);

    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
  });

  test('rejects a payment that does not match the total of the order', async () => {
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ totalCents: 2253 }),
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(
      paymentService.confirmCardPayment('pi_123', owner),
    ).rejects.toThrow(PaymentAmountMismatchError);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test('denies a non-admin who does not own the payment', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1', userId: 'someone-else' },
    });

    await expect(
      paymentService.confirmCardPayment('pi_123', owner),
    ).rejects.toThrow(PaymentAccessDeniedError);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test('denies a non-admin when the payment has no owner', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1' },
    });

    await expect(
      paymentService.confirmCardPayment('pi_123', owner),
    ).rejects.toThrow(PaymentAccessDeniedError);
  });

  test('allows an admin to access another user payment', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { orderId: 'order-1', userId: 'someone-else' },
    });

    const paymentDetails = await paymentService.confirmCardPayment('pi_123', {
      id: 'admin-1',
      role: 'ADMIN',
    });

    expect(paymentDetails.receipt.orderId).toBe('order-1');
  });

  test('throws when the payment has no order reference', async () => {
    mockRetrieve.mockResolvedValue({
      id: 'pi_123',
      status: 'succeeded',
      amount: 2125,
      amount_received: 2125,
      currency: 'usd',
      metadata: { userId: 'user-1' },
    });

    await expect(
      paymentService.confirmCardPayment('pi_123', owner),
    ).rejects.toThrow(PaymentOrderNotFoundError);
  });
});

describe('paymentService.processWebhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(),
    );
    vi.mocked(orderService.getById).mockResolvedValue(buildOrder());
    vi.mocked(orderService.updateStatus).mockResolvedValue(
      buildOrder({ status: 'PENDING' }),
    );
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', 'whsec-test-123');
  });

  test('throws when the webhook secret is not configured', async () => {
    vi.stubEnv('STRIPE_WEBHOOK_SECRET', '');

    await expect(
      paymentService.processWebhook('{}', 'signature'),
    ).rejects.toThrow(StripeWebhookSecretMissingError);
    expect(mockConstructEvent).not.toHaveBeenCalled();

    vi.unstubAllEnvs();
  });

  test('throws InvalidWebhookSignatureError when verification fails', async () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('No signatures found matching the expected signature');
    });
    const consoleErrorSpy = vi.spyOn(console, 'error');
    const consoleWarnSpy = vi
      .spyOn(console, 'warn')
      .mockImplementation(() => {});

    await expect(
      paymentService.processWebhook('{}', 'bad-signature'),
    ).rejects.toThrow(InvalidWebhookSignatureError);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledOnce();
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  test('processes payment_intent.succeeded events', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.succeeded',
      data: { object: buildPaymentIntent({ orderId: 'order-1' }) },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
    expect(orderService.updateStatus).not.toHaveBeenCalled();
  });

  test('processes payment_intent.payment_failed events', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'payment_intent.payment_failed',
      data: { object: buildPaymentIntent({ orderId: 'order-1' }) },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.updateStatus).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test.each(['refund.created', 'refund.updated', 'refund.failed'])(
    'records what Stripe says about a refund in %s events',
    async (type) => {
      const stripeRefund = {
        id: 're_1',
        status: 'failed',
        payment_intent: 'pi_1',
      };
      vi.mocked(paymentRepository.findByProviderPaymentId).mockResolvedValue(
        storedPayment,
      );
      mockConstructEvent.mockReturnValue({
        type,
        data: { object: stripeRefund },
      });

      await paymentService.processWebhook('{}', 'signature');

      expect(paymentRepository.findByProviderPaymentId).toHaveBeenCalledWith(
        'pi_1',
      );
      expect(refundService.recordStripeRefund).toHaveBeenCalledWith(
        stripeRefund,
        storedPayment,
      );
    },
  );

  test('alerts about a card dispute with its order and the last day to answer', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    vi.mocked(paymentRepository.findByProviderPaymentId).mockResolvedValue(
      storedPayment,
    );
    mockConstructEvent.mockReturnValue({
      type: 'charge.dispute.created',
      data: {
        object: {
          id: 'dp_1',
          amount: 2125,
          reason: 'fraudulent',
          payment_intent: { id: 'pi_1' },
          evidence_details: { due_by: Date.UTC(2027, 0, 10) / 1000 },
        },
      },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(paymentRepository.findByProviderPaymentId).toHaveBeenCalledWith(
      'pi_1',
    );
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      'Stripe dispute dp_1, order order-1, $21.25, reason fraudulent. Answer it in the Stripe dashboard before 2027-01-10.',
    );
    consoleError.mockRestore();
  });

  test('ignores unrelated event types', async () => {
    mockConstructEvent.mockReturnValue({
      type: 'charge.refunded',
      data: { object: {} },
    });

    await paymentService.processWebhook('{}', 'signature');

    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.updateStatus).not.toHaveBeenCalled();
  });
});

const buildPayPalOrder = (overrides: Record<string, unknown> = {}) => ({
  id: 'paypal-order-1',
  status: 'APPROVED',
  orderId: 'order-1',
  amountCents: 2125,
  currency: 'USD',
  payerEmail: 'john@example.com',
  payerName: 'John Doe',
  payerAddress: {
    address: '1 Main Street',
    city: 'Springfield',
    state: 'IL',
    zipCode: '62701',
  },
  ...overrides,
});

describe('paymentService.capturePayPalOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ userId: 'user-1', status: 'PENDING' }),
    );
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(),
    );
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue(
      undefined,
    );
    mockPayPalGetOrder.mockResolvedValue(buildPayPalOrder());
    mockPayPalCaptureOrder.mockResolvedValue(
      buildPayPalOrder({
        status: 'COMPLETED',
        capture: {
          id: 'capture-1',
          status: 'COMPLETED',
          isDeclined: false,
          amountCents: 2125,
        },
      }),
    );
  });

  test('saves the capture of PayPal, so it can be refunded', async () => {
    await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(paymentRepository.create).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      provider: 'PAYPAL',
      providerPaymentId: 'capture-1',
      amountCents: 2125,
    });
  });

  test('confirms the order and warns when PayPal does not return its capture', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    mockPayPalCaptureOrder.mockResolvedValue(
      buildPayPalOrder({ status: 'COMPLETED' }),
    );

    await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(paymentRepository.create).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('did not return the capture of order order-1'),
    );
    consoleErrorSpy.mockRestore();
  });

  test('captures an approved order for the owner, marks it paid and emails the payer', async () => {
    const confirmation = await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(confirmation).toEqual({
      orderId: 'order-1',
      status: 'PAID',
      amountCents: 2125,
    });
    expect(mockPayPalCaptureOrder).toHaveBeenCalledWith(
      'paypal-order-1',
      'paypal-capture-order-1',
    );
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 'order-1',
        customerEmail: 'john@example.com',
        customerName: 'John Doe',
        locale: 'es',
        shippingAddress: {
          address: '1 Main Street',
          city: 'Springfield',
          state: 'IL',
          zipCode: '62701',
        },
      }),
    );
  });

  test('emails the details stored on the order even without payer information', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(storedDeliveryDetails),
    );
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({ payerEmail: undefined, payerName: undefined }),
    );

    await paymentService.capturePayPalOrder(
      'paypal-order-1',
      {
        id: 'user-1',
        role: 'USER',
      },
      'es',
    );

    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
      expect.objectContaining(storedRecipient),
    );
  });

  test('does not charge the buyer when the order was already paid another way', async () => {
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ userId: 'user-1', status: 'PAID' }),
    );

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(PayPalCaptureFailedError);
    expect(mockPayPalCaptureOrder).not.toHaveBeenCalled();
  });

  test('does not capture again an order that PayPal already captured', async () => {
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({
        status: 'COMPLETED',
        capture: {
          id: 'capture-1',
          status: 'COMPLETED',
          isDeclined: false,
          amountCents: 2125,
        },
      }),
    );

    const confirmation = await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(mockPayPalCaptureOrder).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
    expect(confirmation.status).toBe('PAID');
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  test('marks the order paid but skips the email when payer info is missing', async () => {
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({ payerEmail: undefined, payerName: undefined }),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const confirmation = await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(confirmation.status).toBe('PAID');
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Manual review required'),
    );

    consoleErrorSpy.mockRestore();
  });

  test('keeps the purchase successful when the confirmation email fails', async () => {
    vi.mocked(orderService.sendOrderConfirmationEmail).mockRejectedValue(
      new OrderEmailSendFailedError(),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const confirmation = await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'user-1', role: 'USER' },
      'es',
    );

    expect(confirmation.status).toBe('PAID');
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      '%s',
      'PayPal order confirmation email failed:',
      expect.anything(),
    );

    consoleErrorSpy.mockRestore();
  });

  test('rethrows insufficient stock so the API route maps it to 409', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new InsufficientStockError(),
    );
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(InsufficientStockError);
    expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Manual refund review required'),
    );

    consoleErrorSpy.mockRestore();
  });

  test('throws when the buyer never approved the order', async () => {
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({ status: 'CREATED' }),
    );

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(PayPalCaptureFailedError);
    expect(mockPayPalCaptureOrder).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test('throws when the PayPal capture does not complete', async () => {
    mockPayPalCaptureOrder.mockResolvedValue(
      buildPayPalOrder({ status: 'DECLINED' }),
    );

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(PayPalCaptureFailedError);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test.each([
    {
      answer: 'an error',
      capture: () =>
        Promise.reject(
          new PayPalApiError('Declined', {
            status: 422,
            issue: 'INSTRUMENT_DECLINED',
          }),
        ),
    },
    {
      answer: 'a declined capture',
      capture: () =>
        Promise.resolve(
          buildPayPalOrder({
            status: 'COMPLETED',
            capture: {
              id: 'capture-1',
              status: 'DECLINED',
              isDeclined: true,
              amountCents: 2125,
            },
          }),
        ),
    },
  ])(
    'does not mark the order paid when PayPal declines with $answer',
    async ({ capture }) => {
      mockPayPalCaptureOrder.mockImplementation(capture);

      await expect(
        paymentService.capturePayPalOrder(
          'paypal-order-1',
          { id: 'user-1', role: 'USER' },
          'es',
        ),
      ).rejects.toThrow(PayPalPaymentDeclinedError);
      expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
      expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    },
  );

  test('does not call a payment declined when PayPal had already captured it', async () => {
    const alreadyCaptured = new PayPalApiError('Already captured', {
      status: 422,
      issue: 'ORDER_ALREADY_CAPTURED',
    });
    mockPayPalCaptureOrder.mockRejectedValue(alreadyCaptured);

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        { id: 'user-1', role: 'USER' },
        'es',
      ),
    ).rejects.toBe(alreadyCaptured);
  });

  test('throws when the PayPal order is not linked to an order', async () => {
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({ orderId: undefined }),
    );

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(PaymentOrderNotFoundError);
    expect(orderService.getById).not.toHaveBeenCalled();
  });

  test.each([
    ['a lower amount', { amountCents: 1 }],
    ['a higher amount', { amountCents: 2126 }],
    ['another currency', { currency: 'MXN' }],
    ['no amount', { amountCents: undefined }],
    [
      'a lower amount already captured',
      { amountCents: 1, status: 'COMPLETED' },
    ],
  ])('does not confirm a payment with %s', async (_name, overrides) => {
    mockPayPalGetOrder.mockResolvedValue(buildPayPalOrder(overrides));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        { id: 'user-1', role: 'USER' },
        'es',
      ),
    ).rejects.toThrow(PaymentAmountMismatchError);
    expect(mockPayPalCaptureOrder).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('manual review required'),
    );

    consoleErrorSpy.mockRestore();
  });

  test('denies a non-admin who does not own the order', async () => {
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ userId: 'someone-else', status: 'PENDING' }),
    );

    await expect(
      paymentService.capturePayPalOrder(
        'paypal-order-1',
        {
          id: 'user-1',
          role: 'USER',
        },
        'es',
      ),
    ).rejects.toThrow(PaymentAccessDeniedError);
    expect(mockPayPalCaptureOrder).not.toHaveBeenCalled();
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
  });

  test('allows an admin to capture for another user', async () => {
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ userId: 'someone-else', status: 'PENDING' }),
    );

    const confirmation = await paymentService.capturePayPalOrder(
      'paypal-order-1',
      { id: 'admin-1', role: 'ADMIN' },
      'es',
    );

    expect(confirmation.orderId).toBe('order-1');
    expect(mockPayPalCaptureOrder).toHaveBeenCalledTimes(1);
  });
});

describe('paymentService.settleUnpaidOrders', () => {
  const createdAt = new Date('2026-12-29T12:00:00Z');
  const cardOrder = {
    id: 'order-1',
    paymentMethod: 'CARD' as const,
    paypalOrderId: null,
    createdAt,
  };
  const paypalOrder = {
    id: 'order-1',
    paymentMethod: 'PAYPAL' as const,
    paypalOrderId: 'paypal-order-1',
    createdAt,
  };
  const findPaymentIntents = (
    status: string,
    overrides: Partial<Stripe.PaymentIntent> = {},
  ) =>
    mockList.mockReturnValue([
      { id: 'pi_other', status: 'succeeded', metadata: { orderId: 'order-9' } },
      {
        id: 'pi_1',
        status,
        amount_received: 2125,
        currency: 'usd',
        metadata: { orderId: 'order-1', userId: 'user-1' },
        ...overrides,
      },
    ]);
  const findCapture = (status: string | undefined, isDeclined = false) =>
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({
        status: 'COMPLETED',
        capture: { id: 'capture-1', status, isDeclined, amountCents: 2125 },
      }),
    );
  const nothing = { recoveredOrders: 0, cancelledOrders: 0, failedOrders: 0 };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const order = buildOrder({ status: 'PENDING', ...storedDeliveryDetails });
    vi.mocked(orderService.getById).mockImplementation(() =>
      Promise.resolve({ ...order }),
    );
    vi.mocked(orderService.confirmOnlinePayment).mockImplementation(() => {
      order.status = 'PAID';
      return Promise.resolve({ ...order });
    });
    vi.mocked(orderService.getPaidPendingIds).mockResolvedValue([]);
    vi.mocked(orderService.getAbandoned).mockResolvedValue([cardOrder]);
    vi.mocked(orderService.cancelAbandoned).mockResolvedValue(true);
    vi.mocked(paymentRepository.create).mockResolvedValue(storedPayment);
  });

  afterEach(() => {
    vi.mocked(console.error).mockRestore();
  });

  test('cancels the card payment before its order', async () => {
    findPaymentIntents('requires_payment_method');

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      cancelledOrders: 1,
    });
    expect(mockList).toHaveBeenCalledExactlyOnceWith({
      created: {
        gte: Date.UTC(2026, 11, 29, 11, 50) / 1000,
        lte: Date.UTC(2026, 11, 29, 12, 10) / 1000,
      },
      expand: ['data.latest_charge'],
      limit: 100,
    });
    expect(mockCancel).toHaveBeenCalledExactlyOnceWith('pi_1', {
      cancellation_reason: 'abandoned',
    });
    expect(mockCancel.mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(orderService.cancelAbandoned).mock.invocationCallOrder[0],
    );
  });

  test.each(['canceled', 'missing'])(
    'cancels an order whose card payment is %s',
    async (status) => {
      if (status === 'missing') mockList.mockReturnValue([]);
      else findPaymentIntents(status);

      await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
        ...nothing,
        cancelledOrders: 1,
      });
      expect(mockCancel).not.toHaveBeenCalled();
    },
  );

  test('confirms a card order that was paid without us knowing', async () => {
    findPaymentIntents('succeeded', {
      latest_charge: { amount_refunded: 0 } as never,
    });

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      recoveredOrders: 1,
    });
    expect(paymentRepository.create).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      provider: 'STRIPE',
      providerPaymentId: 'pi_1',
      amountCents: 2125,
    });
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledOnce();
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Check the webhook'),
    );
  });

  test('leaves alone a card payment of another amount', async () => {
    findPaymentIntents('succeeded', { amount_received: 100 });

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual(nothing);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledOnce();
  });

  test('asks for a review of a card payment that was given back', async () => {
    findPaymentIntents('succeeded', {
      latest_charge: { amount_refunded: 500 } as never,
    });

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual(nothing);
    expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('was given back'),
    );
  });

  test('waits for a card payment that is in process', async () => {
    findPaymentIntents('processing');

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual(nothing);
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
  });

  test('confirms a PayPal order that was paid without us knowing', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([paypalOrder]);
    findCapture('COMPLETED');

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      recoveredOrders: 1,
    });
    expect(mockPayPalGetOrder).toHaveBeenCalledExactlyOnceWith(
      'paypal-order-1',
    );
    expect(paymentRepository.create).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      provider: 'PAYPAL',
      providerPaymentId: 'capture-1',
      amountCents: 2125,
    });
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledOnce();
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
    expect(mockList).not.toHaveBeenCalled();
  });

  test.each([
    { name: 'nobody approved', capture: undefined },
    { name: 'PayPal declined', capture: 'DECLINED' },
  ])('cancels a PayPal order that $name', async ({ capture }) => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([paypalOrder]);
    if (capture) findCapture(capture, true);
    else
      mockPayPalGetOrder.mockResolvedValue(
        buildPayPalOrder({ status: 'CREATED', capture: undefined }),
      );

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      cancelledOrders: 1,
    });
  });

  test('cancels an order that PayPal no longer knows', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([paypalOrder]);
    mockPayPalGetOrder.mockRejectedValue(
      new PayPalApiError('Not found', { status: 404 }),
    );

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      cancelledOrders: 1,
    });
  });

  test('cancels an order that never reached PayPal', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([
      { ...paypalOrder, paypalOrderId: null },
    ]);

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      cancelledOrders: 1,
    });
    expect(mockPayPalGetOrder).not.toHaveBeenCalled();
  });

  test.each([
    { status: 'PENDING', alerts: 0 },
    { status: 'REFUNDED', alerts: 1 },
    { status: 'PARTIALLY_REFUNDED', alerts: 1 },
  ])(
    'leaves alone a PayPal payment that is $status',
    async ({ status, alerts }) => {
      vi.mocked(orderService.getAbandoned).mockResolvedValue([paypalOrder]);
      findCapture(status);

      await expect(paymentService.settleUnpaidOrders()).resolves.toEqual(
        nothing,
      );
      expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
      expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledTimes(alerts);
    },
  );

  test('never cancels a PayPal order while PayPal does not answer', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([paypalOrder]);
    mockPayPalGetOrder.mockRejectedValue(
      new PayPalApiError('Outage', { status: 500 }),
    );

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      failedOrders: 1,
    });
    expect(orderService.cancelAbandoned).not.toHaveBeenCalled();
  });

  test('marks as paid an order whose payment was saved but not applied', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([]);
    vi.mocked(orderService.getPaidPendingIds).mockResolvedValue(['order-1']);

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      recoveredOrders: 1,
    });
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledExactlyOnceWith(
      'order-1',
    );
  });

  test('asks for a review when the stock of a paid order ran out', async () => {
    vi.mocked(orderService.getAbandoned).mockResolvedValue([]);
    vi.mocked(orderService.getPaidPendingIds).mockResolvedValue(['order-1']);
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new InsufficientStockError(),
    );

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual(nothing);
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('manual refund review'),
    );
  });

  test('goes on with the next order when one fails', async () => {
    vi.mocked(orderService.getPaidPendingIds).mockResolvedValue(['order-3']);
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new Error('Database down'),
    );
    vi.mocked(orderService.getAbandoned).mockResolvedValue([
      cardOrder,
      { ...paypalOrder, id: 'order-2', paypalOrderId: null },
    ]);
    mockList.mockImplementation(() => {
      throw new Error('Stripe is down');
    });

    await expect(paymentService.settleUnpaidOrders()).resolves.toEqual({
      ...nothing,
      cancelledOrders: 1,
      failedOrders: 2,
    });
    expect(orderService.cancelAbandoned).toHaveBeenCalledExactlyOnceWith(
      'order-2',
    );
  });
});

describe('paymentService.processPayPalWebhook', () => {
  const signature = {
    authAlgorithm: 'SHA256withRSA',
    certificateUrl: 'https://api.sandbox.paypal.com/certs/1',
    transmissionId: 'transmission-1',
    transmissionSignature: 'signature-1',
    transmissionTime: '2026-12-24T12:00:00Z',
  };
  const buildEvent = (eventType: string, resource: object = {}) =>
    JSON.stringify({
      event_type: eventType,
      resource: { id: 'resource-1', ...resource },
    });
  const captureCompleted = buildEvent('PAYMENT.CAPTURE.COMPLETED', {
    supplementary_data: { related_ids: { order_id: 'paypal-order-1' } },
  });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubEnv('PAYPAL_WEBHOOK_ID', 'webhook-1');
    mockIsWebhookAuthentic.mockResolvedValue(true);
    mockPayPalGetOrder.mockResolvedValue(
      buildPayPalOrder({
        status: 'COMPLETED',
        capture: {
          id: 'capture-1',
          status: 'COMPLETED',
          isDeclined: false,
          amountCents: 2125,
        },
      }),
    );
    vi.mocked(orderService.getById).mockResolvedValue(
      buildOrder({ status: 'PENDING' }),
    );
    vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
      buildOrder(storedDeliveryDetails),
    );
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue(
      undefined,
    );
    vi.mocked(userService.getLocale).mockResolvedValue('es');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(console.error).mockRestore();
  });

  test('confirms the order of a customer who closed the page after paying', async () => {
    await paymentService.processPayPalWebhook(captureCompleted, signature);

    expect(mockIsWebhookAuthentic).toHaveBeenCalledExactlyOnceWith({
      ...signature,
      webhookId: 'webhook-1',
      body: captureCompleted,
    });
    expect(mockPayPalGetOrder).toHaveBeenCalledWith('paypal-order-1');
    expect(paymentRepository.create).toHaveBeenCalledExactlyOnceWith({
      orderId: 'order-1',
      provider: 'PAYPAL',
      providerPaymentId: 'capture-1',
      amountCents: 2125,
    });
    expect(orderService.confirmOnlinePayment).toHaveBeenCalledWith('order-1');
    expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith({
      orderId: 'order-1',
      ...storedRecipient,
      locale: 'es',
    });
  });

  test.each([
    { isNew: true, alerts: 1 },
    { isNew: false, alerts: 0 },
  ])(
    'alerts once about a payment for a cancelled order (new payment: $isNew)',
    async ({ isNew, alerts }) => {
      vi.mocked(paymentRepository.create).mockResolvedValueOnce(
        isNew ? storedPayment : undefined,
      );
      vi.mocked(orderService.confirmOnlinePayment).mockResolvedValue(
        buildOrder({ status: 'CANCELLED' }),
      );

      await paymentService.processPayPalWebhook(captureCompleted, signature);

      expect(console.error).toHaveBeenCalledTimes(alerts);
      expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
    },
  );

  test('changes nothing when PayPal did not sign the event', async () => {
    mockIsWebhookAuthentic.mockResolvedValue(false);
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(
      paymentService.processPayPalWebhook(captureCompleted, signature),
    ).rejects.toThrow(InvalidWebhookSignatureError);
    expect(mockPayPalGetOrder).not.toHaveBeenCalled();
    expect(paymentRepository.create).not.toHaveBeenCalled();
  });

  test('throws when the webhook id is not configured', async () => {
    vi.stubEnv('PAYPAL_WEBHOOK_ID', '');

    await expect(
      paymentService.processPayPalWebhook(captureCompleted, signature),
    ).rejects.toThrow(PayPalWebhookIdMissingError);
    expect(mockIsWebhookAuthentic).not.toHaveBeenCalled();
  });

  test.each(['PAYMENT.CAPTURE.REFUNDED', 'PAYMENT.REFUND.FAILED'])(
    'records the refund of a %s event',
    async (eventType) => {
      vi.mocked(paymentRepository.findByProviderPaymentId).mockResolvedValue(
        storedPayment,
      );

      await paymentService.processPayPalWebhook(
        buildEvent(eventType, {
          links: [
            {
              rel: 'self',
              href: 'https://api.paypal.com/v2/payments/refunds/resource-1',
            },
            {
              rel: 'up',
              href: 'https://api.paypal.com/v2/payments/captures/capture-1',
            },
          ],
        }),
        signature,
      );

      expect(paymentRepository.findByProviderPaymentId).toHaveBeenCalledWith(
        'capture-1',
      );
      expect(refundService.recordPayPalRefund).toHaveBeenCalledExactlyOnceWith(
        'resource-1',
        storedPayment,
      );
    },
  );

  test('alerts about a dispute with its order and the last day to answer', async () => {
    vi.mocked(paymentRepository.findByProviderPaymentId).mockResolvedValue(
      storedPayment,
    );

    await paymentService.processPayPalWebhook(
      JSON.stringify({
        event_type: 'CUSTOMER.DISPUTE.CREATED',
        resource: {
          dispute_id: 'PP-D-1',
          reason: 'MERCHANDISE_OR_SERVICE_NOT_RECEIVED',
          disputed_transactions: [{ seller_transaction_id: 'capture-1' }],
          dispute_amount: { currency_code: 'USD', value: '21.25' },
          seller_response_due_date: '2027-01-10T08:00:00.000Z',
        },
      }),
      signature,
    );

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      'PayPal dispute PP-D-1, order order-1, $21.25, reason MERCHANDISE_OR_SERVICE_NOT_RECEIVED. Answer it in the PayPal dashboard before 2027-01-10.',
    );
  });

  test('alerts about a dispute that only has its id', async () => {
    await paymentService.processPayPalWebhook(
      JSON.stringify({
        event_type: 'CUSTOMER.DISPUTE.CREATED',
        resource: { dispute_id: 'PP-D-2' },
      }),
      signature,
    );

    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      'PayPal dispute PP-D-2, payment unknown, which is not linked to an order. Answer it in the PayPal dashboard.',
    );
  });

  test('ignores other events', async () => {
    await paymentService.processPayPalWebhook(
      buildEvent('CHECKOUT.ORDER.APPROVED'),
      signature,
    );

    expect(mockPayPalGetOrder).not.toHaveBeenCalled();
    expect(refundService.recordPayPalRefund).not.toHaveBeenCalled();
  });

  test.each([
    {
      reason: 'the capture names no PayPal order',
      event: buildEvent('PAYMENT.CAPTURE.COMPLETED'),
      paypalOrder: buildPayPalOrder(),
    },
    {
      reason: 'the PayPal order names no order of the store',
      event: captureCompleted,
      paypalOrder: buildPayPalOrder({
        orderId: undefined,
        capture: {
          id: 'capture-1',
          status: 'COMPLETED',
          isDeclined: false,
          amountCents: 2125,
        },
      }),
    },
  ])('asks for a review when $reason', async ({ event, paypalOrder }) => {
    mockPayPalGetOrder.mockResolvedValue(paypalOrder);

    await paymentService.processPayPalWebhook(event, signature);

    expect(paymentRepository.create).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('manual review required'),
    );
  });

  test.each([
    { reason: 'the amount is lower', overrides: { amountCents: 1 } },
    { reason: 'the currency is different', overrides: { currency: 'MXN' } },
  ])(
    'does not confirm a captured payment when $reason',
    async ({ overrides }) => {
      mockPayPalGetOrder.mockResolvedValue(
        buildPayPalOrder({
          status: 'COMPLETED',
          capture: {
            id: 'capture-1',
            status: 'COMPLETED',
            isDeclined: false,
            amountCents: 2125,
          },
          ...overrides,
        }),
      );

      await paymentService.processPayPalWebhook(captureCompleted, signature);

      expect(paymentRepository.create).not.toHaveBeenCalled();
      expect(orderService.confirmOnlinePayment).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining('does not match the total of order order-1'),
      );
    },
  );

  test.each([
    { error: new OrderNotFoundError(), message: 'missing order order-1' },
    { error: new InsufficientStockError(), message: 'Insufficient stock' },
  ])(
    'does not ask PayPal to repeat an event that cannot succeed: $message',
    async ({ error, message }) => {
      vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(error);

      await paymentService.processPayPalWebhook(captureCompleted, signature);

      expect(orderService.sendOrderConfirmationEmail).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith(
        expect.stringContaining(message),
      );
    },
  );

  test('rethrows unexpected errors so PayPal repeats the event', async () => {
    vi.mocked(orderService.confirmOnlinePayment).mockRejectedValue(
      new Error('Database down'),
    );

    await expect(
      paymentService.processPayPalWebhook(captureCompleted, signature),
    ).rejects.toThrow('Database down');
  });
});
