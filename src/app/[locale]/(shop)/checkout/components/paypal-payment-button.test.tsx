import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest';

import type { CheckoutRequest } from '@/features/orders/validators';

import { PayPalPaymentButton } from './paypal-payment-button';

const { mockRefreshCart, mockRouterPush } = vi.hoisted(() => ({
  mockRefreshCart: vi.fn(),
  mockRouterPush: vi.fn(),
}));
const paypalState = vi.hoisted(() => ({
  loadingStatus: 'resolved',
  eligibleMethods: ['paypal'],
}));

interface PayPalButtonHandlers {
  createOrder?: () => Promise<{ orderId: string }>;
  onApprove?: (data: { orderId: string }) => Promise<void>;
  onError?: (error: Error) => void;
}

let capturedHandlers: PayPalButtonHandlers = {};

vi.mock('next-intl', () => ({
  useLocale: () => 'es',
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) =>
        [
          'InsufficientStockError',
          'createError.CheckoutTotalChangedError',
          'createError.InsufficientStockError',
          'createError.ProductNotFoundError',
        ].includes(key),
    }),
}));

vi.mock('@paypal/react-paypal-js', () => ({
  INSTANCE_LOADING_STATE: {
    PENDING: 'pending',
    RESOLVED: 'resolved',
    REJECTED: 'rejected',
  },
  usePayPal: () => ({ loadingStatus: paypalState.loadingStatus }),
  useEligibleMethods: () => ({
    isLoading: false,
    eligiblePaymentMethods: {
      isEligible: (method: string) =>
        paypalState.eligibleMethods.includes(method),
    },
  }),
  PayPalOneTimePaymentButton: (props: PayPalButtonHandlers) => {
    capturedHandlers = props;
    return <div data-testid="paypal-button">PayPal</div>;
  },
  PayLaterOneTimePaymentButton: () => <div data-testid="pay-later-button" />,
  VenmoOneTimePaymentButton: () => <div data-testid="venmo-button" />,
  PayPalGuestPaymentButton: () => <div data-testid="guest-button" />,
}));

vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({ refreshCart: mockRefreshCart }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

const items: CheckoutRequest['items'] = [
  { id: 'prod-1', quantity: 2, base: 'water' },
];

const mockTotalChange = vi.fn();

const renderButton = (isFormValid: boolean, isCalculatingTax = false) => {
  return render(
    <PayPalPaymentButton
      items={items}
      totalCents={2_120}
      isCalculatingTax={isCalculatingTax}
      onTotalChange={mockTotalChange}
      getValues={() => ({
        name: 'Test',
        email: 'test@example.com',
        address: '123 St',
        city: 'City',
        state: 'CA',
        postalCode: '12345',
        orderNotes: 'Ring twice',
      })}
      isFormValid={isFormValid}
    />,
  );
};

describe('PayPalPaymentButton', () => {
  beforeEach(() => {
    capturedHandlers = {};
    paypalState.loadingStatus = 'resolved';
    paypalState.eligibleMethods = ['paypal'];
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test('hides the buttons while the tax is being calculated', () => {
    renderButton(true, true);

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(screen.queryByTestId('paypal-button')).not.toBeInTheDocument();
  });

  test('renders the PayPal and guest card buttons when form is valid', () => {
    renderButton(true);
    expect(screen.getByTestId('paypal-button')).toBeInTheDocument();
    expect(screen.getByTestId('guest-button')).toBeInTheDocument();
    expect(screen.queryByTestId('pay-later-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('venmo-button')).not.toBeInTheDocument();
  });

  test('renders Pay Later and Venmo only when the buyer is eligible', () => {
    paypalState.eligibleMethods = ['paypal', 'paylater', 'venmo'];
    renderButton(true);
    expect(screen.getByTestId('pay-later-button')).toBeInTheDocument();
    expect(screen.getByTestId('venmo-button')).toBeInTheDocument();
  });

  test('shows the loading message while the SDK loads', () => {
    paypalState.loadingStatus = 'pending';
    renderButton(true);
    expect(screen.getByText('loading')).toBeInTheDocument();
  });

  test('explains that PayPal is unavailable when the SDK fails to load', () => {
    paypalState.loadingStatus = 'rejected';
    renderButton(true);
    expect(screen.getByText('error.unavailable')).toBeInTheDocument();
  });

  test('shows complete form message when form is invalid', () => {
    renderButton(false);
    expect(screen.getByText('completeForm')).toBeInTheDocument();
  });

  test('creates the order through the server with the cart and shipping details', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ paypalOrderId: 'paypal-order-1' }));
    vi.stubGlobal('fetch', fetchMock);
    renderButton(true);

    const createdOrder = await capturedHandlers.createOrder?.();

    expect(createdOrder).toEqual({ orderId: 'paypal-order-1' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/paypal/create-order',
      expect.objectContaining({ method: 'POST' }),
    );
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({
      totalCents: 2_120,
      items,
      shippingDetails: {
        name: 'Test',
        email: 'test@example.com',
        address: '123 St',
        city: 'City',
        state: 'CA',
        postalCode: '12345',
        orderNotes: 'Ring twice',
      },
    });
  });

  test('shows an error message and stops the payment when the order creation fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: 'Failed' }, { status: 500 })),
    );
    renderButton(true);

    await expect(capturedHandlers.createOrder?.()).rejects.toThrow(
      'Failed to create PayPal order',
    );
    expect(await screen.findByText('error.paymentFailed')).toBeInTheDocument();
  });

  test.each([
    { status: 401, body: {}, message: 'error.signInRequired', refreshes: 0 },
    {
      status: 409,
      body: { errorCode: 'CheckoutTotalChangedError' },
      message: 'createError.CheckoutTotalChangedError',
      refreshes: 1,
    },
    {
      status: 409,
      body: { errorCode: 'InsufficientStockError' },
      message: 'createError.InsufficientStockError',
      refreshes: 1,
    },
    {
      status: 404,
      body: { errorCode: 'ProductNotFoundError' },
      message: 'createError.ProductNotFoundError',
      refreshes: 1,
    },
  ])(
    'keeps showing $message after PayPal reports the failure',
    async ({ status, body, message, refreshes }) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(Response.json(body, { status })),
      );
      renderButton(true);

      await expect(capturedHandlers.createOrder?.()).rejects.toThrow();
      capturedHandlers.onError?.(new Error('PayPal session failed'));

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByText('error.paymentFailed')).not.toBeInTheDocument();
      expect(mockRefreshCart).toHaveBeenCalledTimes(refreshes);
      expect(mockTotalChange).toHaveBeenCalledTimes(
        body.errorCode === 'CheckoutTotalChangedError' ? 1 : 0,
      );
    },
  );

  test('shows an error message when the order request never reaches the server', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    );
    renderButton(true);

    await expect(capturedHandlers.createOrder?.()).rejects.toThrow(
      'Failed to fetch',
    );
    expect(await screen.findByText('error.paymentFailed')).toBeInTheDocument();
  });

  test('shows an error message when the SDK reports an error', async () => {
    renderButton(true);

    capturedHandlers.onError?.(new Error('PayPal session failed'));

    await waitFor(() =>
      expect(screen.getByText('error.paymentFailed')).toBeInTheDocument(),
    );
  });

  test('replaces the guest card button after a failure so the buyer can retry', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: 'Failed' }, { status: 500 })),
    );
    renderButton(true);
    const failedGuestButton = screen.getByTestId('guest-button');

    await expect(capturedHandlers.createOrder?.()).rejects.toThrow();

    await waitFor(() => expect(failedGuestButton).not.toBeInTheDocument());
    expect(screen.getByTestId('guest-button')).toBeInTheDocument();
  });

  test('navigates to the success page after the capture is approved', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          orderId: 'order-1',
          status: 'PAID',
          amountCents: 2125,
        }),
      ),
    );
    renderButton(true);

    await capturedHandlers.onApprove?.({ orderId: 'paypal-order-1' });

    expect(mockRouterPush).toHaveBeenCalledWith({
      pathname: '/checkout/success',
      query: {
        order_id: 'order-1',
        payment_method: 'paypal',
      },
    });
  });

  test.each([
    {
      errorCode: 'PayPalPaymentDeclinedError',
      status: 402,
      message: 'error.declined',
    },
    {
      errorCode: 'PayPalCaptureFailedError',
      status: 502,
      message: 'error.paymentFailed',
    },
  ])(
    'lets the customer try again after $errorCode',
    async ({ errorCode, status, message }) => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ error: 'Failed', errorCode }, { status }),
          ),
      );
      renderButton(true);
      const usedGuestButton = screen.getByTestId('guest-button');

      await capturedHandlers.onApprove?.({ orderId: 'paypal-order-1' });

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.getByTestId('paypal-button')).toBeInTheDocument();
      expect(usedGuestButton).not.toBeInTheDocument();
      expect(screen.getByTestId('guest-button')).toBeInTheDocument();
      expect(mockRouterPush).not.toHaveBeenCalled();
    },
  );

  test.each([
    {
      reason: 'an item sold out after the charge',
      capture: () =>
        Promise.resolve(
          Response.json(
            { error: 'x', errorCode: 'InsufficientStockError' },
            { status: 409 },
          ),
        ),
      message: 'InsufficientStockError',
    },
    {
      reason: 'the server fails after the charge',
      capture: () =>
        Promise.resolve(Response.json({ error: 'x' }, { status: 500 })),
      message: 'error.unverified',
    },
    {
      reason: 'the server times out',
      capture: () =>
        Promise.resolve(new Response('Gateway Timeout', { status: 504 })),
      message: 'error.unverified',
    },
    {
      reason: 'the connection drops',
      capture: () => Promise.reject(new TypeError('Failed to fetch')),
      message: 'error.unverified',
    },
  ])(
    'does not offer to pay again when $reason',
    async ({ capture, message }) => {
      vi.stubGlobal('fetch', vi.fn(capture));
      renderButton(true);

      await capturedHandlers.onApprove?.({ orderId: 'paypal-order-1' });

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(screen.queryByTestId('paypal-button')).not.toBeInTheDocument();
      expect(screen.queryByTestId('guest-button')).not.toBeInTheDocument();
      expect(mockRouterPush).not.toHaveBeenCalled();
    },
  );
});
