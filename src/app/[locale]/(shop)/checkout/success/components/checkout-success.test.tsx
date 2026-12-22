import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CheckoutSuccess } from './checkout-success';

const { mockCompleteCheckout, mockFetch, searchParams } = vi.hoisted(() => ({
  mockCompleteCheckout: vi.fn(),
  mockFetch: vi.fn(),
  searchParams: new URLSearchParams(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) => key === 'InsufficientStockError',
    }),
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams,
}));

vi.mock('@/components/providers/cart-provider', () => ({
  useCart: () => ({ completeCheckout: mockCompleteCheckout }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

describe('CheckoutSuccess', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    mockFetch.mockReset();
    mockCompleteCheckout.mockReset();
    for (const key of [...searchParams.keys()]) searchParams.delete(key);
  });

  test('does not celebrate a visit without a payment or an order', () => {
    render(<CheckoutSuccess />);

    expect(screen.getByText('unverifiedTitle')).toBeInTheDocument();
    expect(screen.queryByText('title')).not.toBeInTheDocument();
    expect(mockCompleteCheckout).not.toHaveBeenCalled();
  });

  test.each([
    { status: 401, body: { error: 'x' }, message: 'errorFetchingOrder' },
    { status: 500, body: { error: 'x' }, message: 'errorFetchingOrder' },
    {
      status: 409,
      body: { error: 'x', errorCode: 'InsufficientStockError' },
      message: 'InsufficientStockError',
    },
  ])(
    'does not celebrate a card payment that cannot be checked ($status)',
    async ({ status, body, message }) => {
      searchParams.set('payment_intent', 'pi_1');
      mockFetch.mockImplementation(async () => Response.json(body, { status }));

      render(<CheckoutSuccess />);

      expect(await screen.findByText('unverifiedTitle')).toBeInTheDocument();
      expect(screen.getByText(message)).toBeInTheDocument();
      expect(screen.queryByText('title')).not.toBeInTheDocument();
      expect(screen.getByText('viewAllOrders')).toBeInTheDocument();
    },
  );

  test('keeps confirming a captured PayPal payment when its order cannot be loaded', async () => {
    searchParams.set('order_id', 'order-1');
    searchParams.set('payment_method', 'paypal');
    mockFetch.mockImplementation(async () =>
      Response.json({ error: 'x' }, { status: 500 }),
    );

    render(<CheckoutSuccess />);

    expect(await screen.findByText('errorFetchingOrder')).toBeInTheDocument();
    expect(screen.getByText('title')).toBeInTheDocument();
  });

  test.each(['PENDING', 'PAID', 'CANCELLED'])(
    'translates the %s status of an order',
    async (status) => {
      searchParams.set('order_id', 'order-1');
      searchParams.set('payment_method', 'physical');
      mockFetch.mockImplementation(async () =>
        Response.json({ id: 'order-1', status, totalCents: 2_119 }),
      );

      render(<CheckoutSuccess />);

      expect(
        await screen.findByText(`status.${status.toLowerCase()}`),
      ).toBeInTheDocument();
      expect(screen.getByText('physicalTitle')).toBeInTheDocument();
      expect(mockCompleteCheckout).toHaveBeenCalledWith('order-1');
    },
  );

  test.each([
    { stripeStatus: 'succeeded', label: 'status.paid' },
    { stripeStatus: 'processing', label: 'status.pending' },
  ])(
    'shows $label for a card payment that is $stripeStatus',
    async ({ stripeStatus, label }) => {
      searchParams.set('payment_intent', 'pi_1');
      mockFetch.mockImplementation(async () =>
        Response.json({
          paymentIntentId: 'pi_1',
          orderId: 'order-1',
          status: stripeStatus,
          amountCents: 2_119,
        }),
      );

      render(<CheckoutSuccess />);

      expect(await screen.findByText(label)).toBeInTheDocument();
      expect(screen.getByText('$21.19')).toBeInTheDocument();
    },
  );

  test.each([
    'requires_payment_method',
    'requires_action',
    'requires_confirmation',
    'canceled',
  ])('does not celebrate a payment that ended as %s', async (stripeStatus) => {
    searchParams.set('payment_intent', 'pi_1');
    mockFetch.mockImplementation(async () =>
      Response.json({
        paymentIntentId: 'pi_1',
        orderId: 'order-1',
        status: stripeStatus,
        amountCents: 2_119,
      }),
    );

    render(<CheckoutSuccess />);

    expect(await screen.findByText('incompleteTitle')).toBeInTheDocument();
    expect(screen.getByText('incompleteSubtitle')).toBeInTheDocument();
    expect(screen.queryByText('title')).not.toBeInTheDocument();
    expect(screen.queryByText('confirmationSent')).not.toBeInTheDocument();
    expect(screen.queryByText('status.pending')).not.toBeInTheDocument();
    expect(screen.getByText('backToStore')).toBeInTheDocument();
    expect(mockCompleteCheckout).not.toHaveBeenCalled();
  });

  test('waits for the payment before saying that it is complete', async () => {
    searchParams.set('payment_intent', 'pi_1');
    const paymentRequest = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(paymentRequest.promise);

    render(<CheckoutSuccess />);

    expect(screen.getByText('confirmingTitle')).toBeInTheDocument();
    expect(mockCompleteCheckout).not.toHaveBeenCalled();
    expect(screen.queryByText('title')).not.toBeInTheDocument();

    paymentRequest.resolve(
      Response.json({
        paymentIntentId: 'pi_1',
        orderId: 'order-1',
        status: 'succeeded',
        amountCents: 2_119,
      }),
    );
    expect(await screen.findByText('title')).toBeInTheDocument();
    expect(screen.getByText('confirmationSent')).toBeInTheDocument();
    expect(mockCompleteCheckout).toHaveBeenCalledWith('pi_1');
  });

  test('explains that the bank is still confirming the payment', async () => {
    searchParams.set('payment_intent', 'pi_1');
    mockFetch.mockImplementation(async () =>
      Response.json({
        paymentIntentId: 'pi_1',
        orderId: 'order-1',
        status: 'processing',
        amountCents: 2_119,
      }),
    );

    render(<CheckoutSuccess />);

    expect(await screen.findByText('processingTitle')).toBeInTheDocument();
    expect(screen.getByText('status.pending')).toBeInTheDocument();
    expect(screen.queryByText('confirmationSent')).not.toBeInTheDocument();
  });
});
