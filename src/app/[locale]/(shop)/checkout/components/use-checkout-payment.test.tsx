import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { Checkout, CheckoutRequest } from '@/features/orders/validators';

import { useCheckoutPayment } from './use-checkout-payment';

const { mockRouter, mockCart } = vi.hoisted(() => ({
  mockRouter: { push: vi.fn() },
  mockCart: { completeCheckout: vi.fn(), refreshCart: vi.fn() },
}));

vi.mock('@/i18n/navigation', () => ({ useRouter: () => mockRouter }));
vi.mock('@/features/products/use-cart', () => ({ useCart: () => mockCart }));

const CREATE_PAYMENT_URL = '/api/stripe/create-payment-intent?locale=es';

const mockFetch = vi.fn<typeof fetch>();
const onFailure = vi.fn();

const shippingDetails: Checkout = {
  name: 'Ana Customer',
  email: 'ana@example.com',
  address: '1 Test Street',
  city: 'Miami',
  state: 'FL',
  postalCode: '33101',
};

const oneCube: CheckoutRequest['items'] = [{ id: 'cube', quantity: 1 }];
const twoCubes: CheckoutRequest['items'] = [{ id: 'cube', quantity: 2 }];

const renderPayment = () =>
  renderHook(
    ({ items, totalCents }) =>
      useCheckoutPayment({
        items,
        totalCents,
        getShippingDetails: () => shippingDetails,
        onFailure,
      }),
    {
      initialProps: { items: oneCube, totalCents: 2_150 },
      wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale="es">{children}</NextIntlClientProvider>
      ),
    },
  );

type PaymentHook = ReturnType<typeof renderPayment>['result'];

const answerWithPayment = (number: number) =>
  mockFetch.mockResolvedValueOnce(
    Response.json({
      orderId: `order-${number}`,
      clientSecret: `secret-${number}`,
    }),
  );

const answerWithError = (status: number, errorCode?: string) =>
  mockFetch.mockResolvedValueOnce(
    Response.json({ error: 'Rejected', errorCode }, { status }),
  );

const prepare = (result: PaymentHook) =>
  act(() => result.current.prepareCardPayment());

const placeOrder = (result: PaymentHook) =>
  act(() => result.current.placePhysicalOrder(shippingDetails));

const getRequestedUrls = () => mockFetch.mock.calls.map(([url]) => url);

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('paying with a card', () => {
  test('creates the payment with the cart, the total and the address', async () => {
    answerWithPayment(1);
    const { result } = renderPayment();

    expect(await prepare(result)).toBe('secret-1');
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      CREATE_PAYMENT_URL,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          totalCents: 2_150,
          items: oneCube,
          shippingDetails,
        }),
      }),
    );
    expect(onFailure).not.toHaveBeenCalled();
  });

  test('trying again with the same cart only updates the address of the order', async () => {
    answerWithPayment(1);
    const { result } = renderPayment();
    await prepare(result);
    mockFetch.mockResolvedValueOnce(Response.json({}));

    expect(await prepare(result)).toBe('secret-1');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenLastCalledWith(
      '/api/orders/order-1/shipping',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify(shippingDetails),
      }),
    );
  });

  test.each([
    { change: 'products', items: twoCubes, totalCents: 2_150 },
    { change: 'total', items: oneCube, totalCents: 2_300 },
  ])(
    'needs a new payment when the $change changed',
    async ({ items, totalCents }) => {
      answerWithPayment(1);
      const { result, rerender } = renderPayment();
      await prepare(result);
      answerWithPayment(2);

      rerender({ items, totalCents });

      expect(await prepare(result)).toBe('secret-2');
      expect(getRequestedUrls()).toEqual([
        CREATE_PAYMENT_URL,
        CREATE_PAYMENT_URL,
      ]);
    },
  );

  test('creates another payment when the order was cancelled meanwhile', async () => {
    answerWithPayment(1);
    const { result } = renderPayment();
    await prepare(result);
    answerWithError(409, 'OrderCancelledError');
    answerWithPayment(2);

    expect(await prepare(result)).toBe('secret-2');
    expect(onFailure).not.toHaveBeenCalled();
  });

  test.each([
    { status: 409, errorCode: 'OrderAlreadyProcessedError' },
    { status: 400, errorCode: undefined },
  ])(
    'does not pay when the address is rejected with $status',
    async ({ status, errorCode }) => {
      answerWithPayment(1);
      const { result } = renderPayment();
      await prepare(result);
      answerWithError(status, errorCode);

      expect(await prepare(result)).toBeNull();
      expect(onFailure).toHaveBeenCalledExactlyOnceWith({
        step: 'deliveryDetails',
        errorCode,
      });
    },
  );

  test('asks to sign in when the session ended', async () => {
    answerWithError(401);
    const { result } = renderPayment();

    expect(await prepare(result)).toBeNull();
    expect(onFailure).toHaveBeenCalledExactlyOnceWith({
      step: 'cardPayment',
      isSignInRequired: true,
    });
  });

  test.each([
    { status: 404, refreshes: 1 },
    { status: 409, refreshes: 1 },
    { status: 500, refreshes: 0 },
  ])(
    'refreshes the cart $refreshes times after an error $status',
    async ({ status, refreshes }) => {
      answerWithError(status, 'InsufficientStockError');
      const { result } = renderPayment();

      await prepare(result);

      expect(mockCart.refreshCart.mock.calls).toEqual(
        Array.from({ length: refreshes }, () => ['es']),
      );
      expect(onFailure).toHaveBeenCalledExactlyOnceWith({
        step: 'cardPayment',
        errorCode: 'InsufficientStockError',
      });
    },
  );

  test('reports the failure when there is no connection', async () => {
    mockFetch.mockRejectedValue(new Error('Offline'));
    const { result } = renderPayment();

    expect(await prepare(result)).toBeNull();
    expect(onFailure).toHaveBeenCalledExactlyOnceWith({ step: 'cardPayment' });
  });
});

describe('paying in person', () => {
  test('empties the cart and opens the confirmation of the order', async () => {
    mockFetch.mockResolvedValue(Response.json({ orderId: 'order-1' }));
    const { result } = renderPayment();

    await placeOrder(result);

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/orders/physical-payment?locale=es',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          totalCents: 2_150,
          items: oneCube,
          shippingDetails,
        }),
      }),
    );
    expect(mockCart.completeCheckout).toHaveBeenCalledExactlyOnceWith(
      'order-1',
    );
    expect(mockRouter.push).toHaveBeenCalledExactlyOnceWith({
      pathname: '/checkout/success',
      query: { order_id: 'order-1', payment_method: 'physical' },
    });
  });

  test('keeps the cart when the order is rejected', async () => {
    answerWithError(400, 'TooManyReservationsError');
    const { result } = renderPayment();

    await placeOrder(result);

    expect(onFailure).toHaveBeenCalledExactlyOnceWith({
      step: 'physicalOrder',
      errorCode: 'TooManyReservationsError',
    });
    expect(mockCart.completeCheckout).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  test('keeps the cart when there is no connection', async () => {
    mockFetch.mockRejectedValue(new Error('Offline'));
    const { result } = renderPayment();

    await placeOrder(result);

    expect(onFailure).toHaveBeenCalledExactlyOnceWith({
      step: 'physicalOrder',
    });
    expect(mockCart.completeCheckout).not.toHaveBeenCalled();
  });
});
