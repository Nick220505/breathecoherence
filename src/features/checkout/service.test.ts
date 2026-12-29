import { beforeEach, describe, expect, test, vi } from 'vitest';

import { BotDetectedError } from '@/features/bot-check/errors';
import { botCheckService } from '@/features/bot-check/service';
import {
  CheckoutTotalChangedError,
  OrderEmailSendFailedError,
} from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { requestLimitService } from '@/features/request-limits/service';
import { PayPalApiError } from '@/lib/paypal/errors';

import {
  PayPalPaymentCreationFailedError,
  PaymentIntentCreationFailedError,
} from './errors';
import { checkoutService } from './service';

const mockCreatePaymentIntent = vi.hoisted(() => vi.fn());
const mockPayPalCreateOrder = vi.hoisted(() => vi.fn());
const mockCreateTaxCalculation = vi.hoisted(() => vi.fn());
const mockListTaxLines = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/features/bot-check/service', () => ({
  botCheckService: { rejectBots: vi.fn() },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: {
    create: vi.fn(),
    getById: vi.fn(),
    savePayPalOrderId: vi.fn(),
    sendOrderConfirmationEmail: vi.fn(),
  },
}));
vi.mock('@/features/products/service', () => ({
  productService: { validateCartItems: vi.fn() },
}));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: vi.fn() },
}));
vi.mock('@/lib/stripe', () => ({
  stripe: {
    paymentIntents: { create: mockCreatePaymentIntent },
    tax: {
      calculations: {
        create: mockCreateTaxCalculation,
        listLineItems: mockListTaxLines,
      },
    },
  },
}));
vi.mock('@/lib/paypal', () => ({
  paypal: { createOrder: mockPayPalCreateOrder },
}));

const customBlendItem: {
  id: string;
  quantity: number;
  customBlend: { base: 'water' | 'brandy'; essenceIds: string[] };
} = {
  id: 'custom-blend-uuid',
  quantity: 1,
  customBlend: {
    base: 'water',
    essenceIds: ['essence-1', 'essence-2'],
  },
};

describe('checkoutService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateTaxCalculation.mockResolvedValue({
      id: 'taxcalc_1',
      tax_amount_exclusive: 140,
    });
    mockListTaxLines.mockResolvedValue({
      data: [
        {
          reference: '0',
          amount_tax: 140,
          tax_breakdown: [
            {
              amount: 120,
              jurisdiction: { level: 'state', display_name: 'Florida' },
              taxability_reason: 'standard_rated',
            },
            {
              amount: 20,
              jurisdiction: { level: 'county', display_name: 'Miami-Dade' },
              taxability_reason: 'standard_rated',
            },
          ],
        },
      ],
    });
    vi.mocked(orderService.getById).mockResolvedValue({
      items: [{ productName: 'Custom Blend', quantity: 1, priceCents: 1999 }],
    } as never);
    vi.mocked(productService.validateCartItems).mockResolvedValue([
      {
        id: 'custom-blend-uuid',
        productId: null,
        quantity: 1,
        name: 'Custom Blend (Olive Essence, Aspen Essence)',
        description: 'Base: water; Essences: Olive Essence, Aspen Essence',
        imageBase64: '/images/custom-blend.jpg',
        priceCents: 1999,
        customBlendEssenceIds: ['essence-1', 'essence-2'],
        base: 'water',
      },
    ]);
    vi.mocked(orderService.create).mockResolvedValue({
      id: 'order-1',
      userId: 'user-1',
      status: 'PENDING',
      totalCents: 2139,
      stateTaxCents: 120,
      countyTaxCents: 20,
      taxCounty: 'Miami-Dade',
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
    });
    vi.mocked(orderService.sendOrderConfirmationEmail).mockResolvedValue();
  });

  describe('createOrder', () => {
    test('does not create the order when its total is not the one the customer saw', async () => {
      await expect(
        checkoutService.createOrder({
          userId: 'user-1',
          items: [customBlendItem],
          totalCents: 2000,
          paymentMethod: 'CARD',
          customerName: 'Customer',
          customerEmail: 'customer@example.com',
          shippingAddress: '1 Main Street',
          shippingCity: 'Miami',
          shippingState: 'FL',
          shippingZipCode: '33101',
          notes: null,
        }),
      ).rejects.toThrow(CheckoutTotalChangedError);
      expect(orderService.create).not.toHaveBeenCalled();
    });

    test('charges no tax on an order shipped to another state', async () => {
      const texasOrder = {
        userId: 'user-1',
        items: [customBlendItem],
        paymentMethod: 'CARD' as const,
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
        shippingAddress: '1 Main Street',
        shippingCity: 'Austin',
        shippingState: 'TX',
        shippingZipCode: '78701',
        notes: null,
      };

      await expect(
        checkoutService.createOrder({ ...texasOrder, totalCents: 2139 }),
      ).rejects.toThrow(CheckoutTotalChangedError);
      await checkoutService.createOrder({ ...texasOrder, totalCents: 1999 });

      expect(orderService.create).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ totalCents: 1999 }),
      );
    });
  });

  describe('getTaxQuote', () => {
    test('gives the tax of the county of delivery', async () => {
      const taxQuote = await checkoutService.getTaxQuote('user-1', {
        items: [customBlendItem],
        shippingAddress: {
          address: '1 Main Street',
          city: 'Miami',
          state: 'FL',
          postalCode: '33101',
        },
      });

      expect(taxQuote).toEqual({ taxCents: 140 });
      expect(orderService.create).not.toHaveBeenCalled();
      expect(requestLimitService.enforce).toHaveBeenCalledExactlyOnceWith(
        'tax-calculation',
        'user-1',
      );
    });

    test('does not pay for a calculation over the limit', async () => {
      vi.mocked(requestLimitService.enforce).mockRejectedValueOnce(
        new TooManyRequestsError(),
      );

      await expect(
        checkoutService.getTaxQuote('user-1', {
          items: [customBlendItem],
          shippingAddress: {
            address: '1 Main Street',
            city: 'Miami',
            state: 'FL',
            postalCode: '33101',
          },
        }),
      ).rejects.toThrow(TooManyRequestsError);
      expect(mockCreateTaxCalculation).not.toHaveBeenCalled();
    });
  });

  describe('createPhysicalOrder', () => {
    const physicalOrderRequest = {
      totalCents: 2149,
      items: [customBlendItem],
      shippingDetails: {
        name: 'Customer',
        email: 'customer@example.com',
        address: '1 Main Street',
        city: 'Miami',
        state: 'FL',
        postalCode: '33101',
        orderNotes: 'I will collect it on Friday',
      },
    };

    test('creates the order with the custom blend snapshot and server-side totals', async () => {
      const confirmation = await checkoutService.createPhysicalOrder(
        'user-1',
        physicalOrderRequest,
        'es',
      );

      expect(confirmation).toEqual({
        orderId: 'order-1',
        status: 'PENDING',
        amountCents: 2139,
      });
      expect(orderService.create).toHaveBeenCalledWith({
        userId: 'user-1',
        paymentMethod: 'PHYSICAL',
        customerName: 'Customer',
        customerEmail: 'customer@example.com',
        shippingAddress: '1 Main Street',
        shippingCity: 'Miami',
        shippingState: 'FL',
        shippingZipCode: '33101',
        notes: 'I will collect it on Friday',
        totalCents: 2149,
        stateTaxCents: 120,
        countyTaxCents: 30,
        taxCounty: 'Osceola',
        items: [
          {
            productId: null,
            productName: 'Custom Blend (Olive Essence, Aspen Essence)',
            productDescription:
              'Base: water; Essences: Olive Essence, Aspen Essence',
            productImageBase64: '/images/custom-blend.jpg',
            customBlendEssenceIds: ['essence-1', 'essence-2'],
            base: 'water',
            quantity: 1,
            priceCents: 1999,
            taxCents: 150,
          },
        ],
      });
      expect(mockCreateTaxCalculation).not.toHaveBeenCalled();
      expect(orderService.sendOrderConfirmationEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId: 'order-1',
          locale: 'es',
          shippingAddress: {
            address: '1 Main Street',
            city: 'Miami',
            state: 'FL',
            zipCode: '33101',
          },
        }),
      );
    });

    test('charges the tax of the store to a customer from another state', async () => {
      await checkoutService.createPhysicalOrder(
        'user-1',
        {
          ...physicalOrderRequest,
          shippingDetails: {
            ...physicalOrderRequest.shippingDetails,
            state: 'TX',
          },
        },
        'es',
      );

      expect(orderService.create).toHaveBeenCalledWith(
        expect.objectContaining({ shippingState: 'TX', totalCents: 2149 }),
      );
    });

    test('still confirms the order when the confirmation email fails', async () => {
      vi.mocked(orderService.sendOrderConfirmationEmail).mockRejectedValue(
        new OrderEmailSendFailedError(),
      );
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      const confirmation = await checkoutService.createPhysicalOrder(
        'user-1',
        physicalOrderRequest,
        'es',
      );

      expect(confirmation.orderId).toBe('order-1');
      consoleErrorSpy.mockRestore();
    });
  });

  test('stores the tax and the county of an order shipped within Florida', async () => {
    await checkoutService.createOrder({
      userId: 'user-1',
      items: [customBlendItem],
      totalCents: 2139,
      paymentMethod: 'CARD',
      customerName: 'Customer',
      customerEmail: 'customer@example.com',
      shippingAddress: '1 Main Street',
      shippingCity: 'Miami',
      shippingState: 'FL',
      shippingZipCode: '33101',
      notes: null,
    });

    expect(orderService.create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        totalCents: 2139,
        stateTaxCents: 120,
        countyTaxCents: 20,
        taxCounty: 'Miami-Dade',
        items: [expect.objectContaining({ taxCents: 140 })],
      }),
    );
  });

  describe('createCardPayment', () => {
    const paymentIntentRequest = {
      totalCents: 2139,
      items: [customBlendItem],
      shippingDetails: {
        name: 'Customer',
        email: 'customer@example.com',
        address: '1 Main Street',
        city: 'Miami',
        state: 'FL',
        postalCode: '33101',
        orderNotes: 'Ring twice',
      },
    };

    test('a bot cannot try cards', async () => {
      vi.mocked(botCheckService.rejectBots).mockRejectedValueOnce(
        new BotDetectedError(),
      );

      await expect(
        checkoutService.createCardPayment('user-1', paymentIntentRequest, 'es'),
      ).rejects.toThrow(BotDetectedError);
      expect(orderService.create).not.toHaveBeenCalled();
      expect(mockCreatePaymentIntent).not.toHaveBeenCalled();
    });

    test('charges the server-side total', async () => {
      mockCreatePaymentIntent.mockResolvedValue({ client_secret: 'secret_1' });

      const paymentIntent = await checkoutService.createCardPayment(
        'user-1',
        paymentIntentRequest,
        'es',
      );

      expect(paymentIntent).toEqual({
        clientSecret: 'secret_1',
        orderId: 'order-1',
      });
      expect(mockCreatePaymentIntent).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 2139,
          currency: 'usd',
          metadata: expect.objectContaining({
            orderId: 'order-1',
            userId: 'user-1',
            locale: 'es',
          }),
        }),
        expect.objectContaining({ idempotencyKey: 'checkout-card-order-1' }),
      );
    });

    test('stores the payment method, delivery details and notes on the order', async () => {
      mockCreatePaymentIntent.mockResolvedValue({ client_secret: 'secret_1' });

      await checkoutService.createCardPayment(
        'user-1',
        paymentIntentRequest,
        'es',
      );

      expect(orderService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentMethod: 'CARD',
          customerName: 'Customer',
          customerEmail: 'customer@example.com',
          shippingAddress: '1 Main Street',
          shippingCity: 'Miami',
          shippingState: 'FL',
          shippingZipCode: '33101',
          notes: 'Ring twice',
        }),
      );
    });

    test('throws when Stripe returns no client secret', async () => {
      mockCreatePaymentIntent.mockResolvedValue({ client_secret: null });

      await expect(
        checkoutService.createCardPayment('user-1', paymentIntentRequest, 'es'),
      ).rejects.toThrow(PaymentIntentCreationFailedError);
    });
  });

  describe('createPayPalPayment', () => {
    const paymentIntentRequest = {
      totalCents: 2139,
      items: [customBlendItem],
      shippingDetails: {
        name: 'Customer',
        email: 'customer@example.com',
        address: '1 Main Street',
        city: 'Miami',
        state: 'FL',
        postalCode: '33101',
        orderNotes: 'Ring twice',
      },
    };

    test('a bot cannot create PayPal orders', async () => {
      vi.mocked(botCheckService.rejectBots).mockRejectedValueOnce(
        new BotDetectedError(),
      );

      await expect(
        checkoutService.createPayPalPayment('user-1', paymentIntentRequest),
      ).rejects.toThrow(BotDetectedError);
      expect(orderService.create).not.toHaveBeenCalled();
      expect(mockPayPalCreateOrder).not.toHaveBeenCalled();
    });

    test('creates the PayPal order with the server-side total and order link', async () => {
      mockPayPalCreateOrder.mockResolvedValue('paypal-order-1');

      const payPalOrder = await checkoutService.createPayPalPayment(
        'user-1',
        paymentIntentRequest,
      );

      expect(payPalOrder).toEqual({ paypalOrderId: 'paypal-order-1' });
      expect(orderService.savePayPalOrderId).toHaveBeenCalledExactlyOnceWith(
        'order-1',
        'paypal-order-1',
      );
      expect(mockPayPalCreateOrder).toHaveBeenCalledWith({
        items: [{ name: 'Custom Blend', quantity: 1, priceCents: 1999 }],
        subtotalCents: 1999,
        taxCents: 140,
        amountCents: 2139,
        orderId: 'order-1',
        customerEmail: 'customer@example.com',
        customerName: 'Customer',
        customerAddress: '1 Main Street',
        customerCity: 'Miami',
        customerState: 'FL',
        customerZipCode: '33101',
      });
    });

    test('nobody can pay a PayPal order that was not linked to its order', async () => {
      mockPayPalCreateOrder.mockResolvedValue('paypal-order-1');
      vi.mocked(orderService.savePayPalOrderId).mockRejectedValueOnce(
        new Error('Database down'),
      );

      await expect(
        checkoutService.createPayPalPayment('user-1', paymentIntentRequest),
      ).rejects.toThrow('Database down');
    });

    test('sends PayPal no tax when the order was charged without it', async () => {
      mockPayPalCreateOrder.mockResolvedValue('paypal-order-1');
      vi.mocked(orderService.create).mockResolvedValue({
        id: 'order-1',
        totalCents: 1999,
      } as never);

      await checkoutService.createPayPalPayment('user-1', {
        ...paymentIntentRequest,
        totalCents: 1999,
        shippingDetails: {
          ...paymentIntentRequest.shippingDetails,
          state: 'TX',
        },
      });

      expect(mockPayPalCreateOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          subtotalCents: 1999,
          taxCents: 0,
          amountCents: 1999,
        }),
      );
    });

    test('stores the payment method, delivery details and notes on the order', async () => {
      mockPayPalCreateOrder.mockResolvedValue('paypal-order-1');

      await checkoutService.createPayPalPayment('user-1', paymentIntentRequest);

      expect(orderService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          paymentMethod: 'PAYPAL',
          customerName: 'Customer',
          customerEmail: 'customer@example.com',
          shippingAddress: '1 Main Street',
          shippingCity: 'Miami',
          shippingState: 'FL',
          shippingZipCode: '33101',
          notes: 'Ring twice',
        }),
      );
    });

    test('throws PayPalPaymentCreationFailedError when the PayPal API fails', async () => {
      mockPayPalCreateOrder.mockRejectedValue(
        new PayPalApiError('PayPal API error (status 500)'),
      );
      const consoleErrorSpy = vi
        .spyOn(console, 'error')
        .mockImplementation(() => {});

      await expect(
        checkoutService.createPayPalPayment('user-1', paymentIntentRequest),
      ).rejects.toThrow(PayPalPaymentCreationFailedError);

      consoleErrorSpy.mockRestore();
    });

    test('rethrows unexpected errors as-is', async () => {
      mockPayPalCreateOrder.mockRejectedValue(new Error('Network down'));

      await expect(
        checkoutService.createPayPalPayment('user-1', paymentIntentRequest),
      ).rejects.toThrow('Network down');
    });
  });
});
