import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { OrderReceipt } from '@/features/checkout/types';

import { CheckoutSuccess } from './checkout-success';

const { mockCompleteCheckout, mockFetch, searchParams, translate } = vi.hoisted(
  () => ({
    mockCompleteCheckout: vi.fn(),
    mockFetch: vi.fn(),
    searchParams: new URLSearchParams(),
    translate: Object.assign((key: string) => key, {
      has: (key: string) => key === 'InsufficientStockError',
    }),
  }),
);

vi.mock('next-intl', () => ({
  useTranslations: () => translate,
  useLocale: () => 'en',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams,
}));

vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({ completeCheckout: mockCompleteCheckout }),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
}));

const receipt: OrderReceipt = {
  orderId: 'order-1',
  status: 'PAID',
  subtotalCents: 1_999,
  taxCents: 120,
  totalCents: 2_119,
  isConfirmationEmailSent: true,
};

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
        Response.json({
          id: 'order-1',
          status,
          totalCents: 2_119,
          confirmationEmailSentAt: '2026-01-01T00:00:00.000Z',
          items: [{ priceCents: 1_999, quantity: 1 }],
        }),
      );

      render(<CheckoutSuccess />);

      expect(
        await screen.findByText(`status.${status.toLowerCase()}`),
      ).toBeInTheDocument();
      expect(screen.getByText('physicalTitle')).toBeInTheDocument();
      expect(screen.getByText('$19.99')).toBeInTheDocument();
      expect(screen.getByText('$1.20')).toBeInTheDocument();
      expect(screen.getByText('$21.19')).toBeInTheDocument();
      await waitFor(() =>
        expect(mockCompleteCheckout).toHaveBeenCalledWith('order-1'),
      );
    },
  );

  test.each([
    {
      stripeStatus: 'succeeded',
      orderStatus: 'PAID',
      label: 'status.paid',
    },
    {
      stripeStatus: 'processing',
      orderStatus: 'PENDING',
      label: 'status.pending',
    },
  ])(
    'shows $label for a card payment that is $stripeStatus',
    async ({ stripeStatus, orderStatus, label }) => {
      searchParams.set('payment_intent', 'pi_1');
      mockFetch.mockImplementation(async () =>
        Response.json({
          paymentIntentId: 'pi_1',
          status: stripeStatus,
          receipt: { ...receipt, status: orderStatus },
        }),
      );

      render(<CheckoutSuccess />);

      expect(await screen.findByText(label)).toBeInTheDocument();
      expect(screen.getByText('$19.99')).toBeInTheDocument();
      expect(screen.getByText('$1.20')).toBeInTheDocument();
      expect(screen.getByText('$21.19')).toBeInTheDocument();
    },
  );

  test('does not claim an email that could not be sent', async () => {
    searchParams.set('payment_intent', 'pi_1');
    mockFetch.mockImplementation(async () =>
      Response.json({
        paymentIntentId: 'pi_1',
        status: 'succeeded',
        receipt: { ...receipt, isConfirmationEmailSent: false },
      }),
    );

    render(<CheckoutSuccess />);

    expect(await screen.findByText('confirmationSending')).toBeInTheDocument();
    expect(
      await screen.findByText('confirmationNotSent', undefined, {
        timeout: 4_000,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('confirmationSent')).not.toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  test('confirms an email that was still being sent at the first look', async () => {
    searchParams.set('payment_intent', 'pi_1');
    const answerWith = (isConfirmationEmailSent: boolean) =>
      Response.json({
        paymentIntentId: 'pi_1',
        status: 'succeeded',
        receipt: { ...receipt, isConfirmationEmailSent },
      });
    mockFetch
      .mockResolvedValueOnce(answerWith(false))
      .mockResolvedValueOnce(answerWith(true));

    render(<CheckoutSuccess />);

    expect(
      await screen.findByText('confirmationSent', undefined, {
        timeout: 4_000,
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText('confirmationNotSent')).not.toBeInTheDocument();
    expect(mockFetch).toHaveBeenLastCalledWith('/api/payments/pi_1');
  });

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
        status: stripeStatus,
        receipt,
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
        status: 'succeeded',
        receipt,
      }),
    );
    expect(await screen.findByText('title')).toBeInTheDocument();
    expect(screen.getByText('confirmationSent')).toBeInTheDocument();
    await waitFor(() =>
      expect(mockCompleteCheckout).toHaveBeenCalledWith('pi_1'),
    );
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/payments/pi_1/confirm',
      { method: 'POST' },
    );
  });

  test('explains that the bank is still confirming the payment', async () => {
    searchParams.set('payment_intent', 'pi_1');
    mockFetch.mockImplementation(async () =>
      Response.json({
        paymentIntentId: 'pi_1',
        status: 'processing',
        receipt: { ...receipt, status: 'PENDING' },
      }),
    );

    render(<CheckoutSuccess />);

    expect(await screen.findByText('processingTitle')).toBeInTheDocument();
    expect(screen.getByText('status.pending')).toBeInTheDocument();
    expect(screen.queryByText('confirmationSent')).not.toBeInTheDocument();
  });
});
