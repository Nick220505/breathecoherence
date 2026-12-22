import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { describe, expect, test, vi, afterEach, beforeEach } from 'vitest';

import type { PaymentIntentRequest } from '@/features/orders/validators';

import { PayPalPaymentButton } from './paypal-payment-button';

const mockRouterPush = vi.hoisted(() => vi.fn());
let capturedHandlers: {
  createOrder?: () => Promise<string>;
  onApprove?: (data: { orderID: string }) => Promise<void>;
} = {};

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@paypal/react-paypal-js/sdk-v5', () => ({
  usePayPalScriptReducer: () => [{ isPending: false }],
  PayPalButtons: (props: {
    createOrder?: () => Promise<string>;
    onApprove?: (data: { orderID: string }) => Promise<void>;
  }) => {
    capturedHandlers = props;
    return <div data-testid="paypal-buttons">PayPal</div>;
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockRouterPush }),
}));

const items: PaymentIntentRequest['items'] = [
  { id: 'prod-1', name: 'Product 1', priceCents: 1_000, quantity: 2 },
];

const renderButton = (isFormValid: boolean) => {
  return render(
    <PayPalPaymentButton
      items={items}
      watch={() => ({
        name: 'Test',
        email: 'test@example.com',
        address: '123 St',
        city: 'City',
        state: 'CA',
        postalCode: '12345',
      })}
      isFormValid={isFormValid}
    />,
  );
};

describe('PayPalPaymentButton', () => {
  beforeEach(() => {
    capturedHandlers = {};
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test('renders paypal buttons when form is valid', () => {
    renderButton(true);
    expect(screen.getByTestId('paypal-buttons')).toBeInTheDocument();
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

    const paypalOrderId = await capturedHandlers.createOrder?.();

    expect(paypalOrderId).toBe('paypal-order-1');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/paypal/create-order',
      expect.objectContaining({ method: 'POST' }),
    );
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(init.body)).toEqual({
      amountCents: 0,
      items,
      shippingDetails: {
        name: 'Test',
        email: 'test@example.com',
        address: '123 St',
        city: 'City',
        state: 'CA',
        zipCode: '12345',
      },
    });
  });

  test('shows an error message when the order creation fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: 'Failed' }, { status: 500 })),
    );
    renderButton(true);

    await capturedHandlers.createOrder?.();

    await waitFor(() =>
      expect(screen.getByText('error.paymentFailed')).toBeInTheDocument(),
    );
  });

  test('shows an unexpected error message when the request throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network down')),
    );
    renderButton(true);

    await capturedHandlers.createOrder?.();

    await waitFor(() =>
      expect(screen.getByText('error.unexpected')).toBeInTheDocument(),
    );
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

    await capturedHandlers.onApprove?.({ orderID: 'paypal-order-1' });

    expect(mockRouterPush).toHaveBeenCalledWith({
      pathname: '/checkout/success',
      query: {
        order_id: 'order-1',
        payment_method: 'paypal',
      },
    });
  });

  test('shows an error message when the capture fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: 'Failed' }, { status: 502 })),
    );
    renderButton(true);

    await capturedHandlers.onApprove?.({ orderID: 'paypal-order-1' });

    await waitFor(() =>
      expect(screen.getByText('error.paymentFailed')).toBeInTheDocument(),
    );
    expect(mockRouterPush).not.toHaveBeenCalled();
  });
});
