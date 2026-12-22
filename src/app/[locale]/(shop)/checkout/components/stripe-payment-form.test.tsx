import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { Checkout } from '@/features/orders/validators';

import { StripePaymentForm } from './stripe-payment-form';

const { mockConfirmPayment, mockFetch, mockSubmit, translate } = vi.hoisted(
  () => ({
    mockConfirmPayment: vi.fn(),
    mockFetch: vi.fn(),
    mockSubmit: vi.fn(),
    translate: Object.assign((key: string) => key, {
      has: (key: string) => key === 'OrderAlreadyProcessedError',
    }),
  }),
);

vi.mock('next-intl', () => ({
  useTranslations: () => translate,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: () => '/checkout/success',
}));

vi.mock('@stripe/react-stripe-js', () => ({
  useStripe: () => ({ confirmPayment: mockConfirmPayment }),
  useElements: () => ({ submit: mockSubmit }),
  PaymentElement: () => <div data-testid="payment-element">Payment</div>,
}));

const checkout: Checkout = {
  name: 'Test Buyer',
  email: 'buyer@example.com',
  address: '123 Main St',
  city: 'Austin',
  state: 'TX',
  postalCode: '78701',
  orderNotes: 'Written after the card form loaded',
};

const pay = () => {
  render(<StripePaymentForm orderId="order-1" getValues={() => checkout} />);
  fireEvent.click(screen.getByRole('button', { name: 'payNow' }));
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mockSubmit.mockResolvedValue({ selectedPaymentMethod: 'card' });
  mockFetch.mockResolvedValue(new Response(null, { status: 204 }));
  mockConfirmPayment.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('StripePaymentForm', () => {
  test('renders stripe payment form', () => {
    render(<StripePaymentForm orderId="order-1" getValues={() => checkout} />);

    expect(screen.getByTestId('payment-element')).toBeInTheDocument();
  });

  test('checks the card, saves the latest details and then charges', async () => {
    pay();

    await waitFor(() => expect(mockConfirmPayment).toHaveBeenCalledTimes(1));
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/orders/order-1/shipping',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify(checkout),
      }),
    );
    expect(mockSubmit).toHaveBeenCalledBefore(mockFetch);
    expect(mockFetch).toHaveBeenCalledBefore(mockConfirmPayment);
  });

  test('stops at an incomplete card', async () => {
    mockSubmit.mockResolvedValue({ error: { message: 'Incomplete card' } });

    pay();

    expect(await screen.findByText('Incomplete card')).toBeInTheDocument();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockConfirmPayment).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
  });

  test.each([
    { status: 401, body: { error: 'x' }, message: 'error.signInRequired' },
    {
      status: 409,
      body: { error: 'x', errorCode: 'OrderAlreadyProcessedError' },
      message: 'OrderAlreadyProcessedError',
    },
    { status: 500, body: { error: 'x' }, message: 'error.saveDeliveryDetails' },
  ])(
    'does not charge the card when saving the details fails with $status',
    async ({ status, body, message }) => {
      mockFetch.mockResolvedValue(Response.json(body, { status }));

      pay();

      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(mockConfirmPayment).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
    },
  );

  test('does not charge the card when the network fails', async () => {
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));

    pay();

    expect(await screen.findByText('error.unexpected')).toBeInTheDocument();
    expect(mockConfirmPayment).not.toHaveBeenCalled();
  });

  test('shows the reason when the bank declines the card', async () => {
    mockConfirmPayment.mockResolvedValue({
      error: { message: 'Your card was declined.' },
    });

    pay();

    expect(
      await screen.findByText('Your card was declined.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
  });
});
