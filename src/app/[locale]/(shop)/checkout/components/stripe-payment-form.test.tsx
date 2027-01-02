import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { type Checkout, checkoutSchema } from '@/features/orders/validators';

import { StripePaymentForm } from './stripe-payment-form';

const {
  elements,
  mockConfirmPayment,
  mockPreparePayment,
  mockPush,
  mockSubmit,
} = vi.hoisted(() => {
  const mockSubmit = vi.fn();
  return {
    elements: { submit: mockSubmit },
    mockConfirmPayment: vi.fn(),
    mockPreparePayment: vi.fn(),
    mockPush: vi.fn(),
    mockSubmit,
  };
});

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: () => '/checkout/success',
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('@stripe/react-stripe-js', () => ({
  useStripe: () => ({ confirmPayment: mockConfirmPayment }),
  useElements: () => elements,
  PaymentElement: () => <div data-testid="payment-element">Payment</div>,
}));

const checkout: Checkout = {
  name: 'Test Buyer',
  email: 'buyer@example.com',
  address: '123 Main St',
  city: 'Austin',
  state: 'TX',
  postalCode: '78701',
  orderNotes: '',
};

interface TestPaymentFormProps {
  details: Checkout;
}

const TestPaymentForm = ({ details }: TestPaymentFormProps) => {
  const form = useForm<Checkout>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onChange',
    defaultValues: details,
  });
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <input aria-label="address" {...form.register('address')} />
      <output>{form.formState.isValid ? 'valid' : 'invalid'}</output>
      <StripePaymentForm
        form={form}
        isTotalReady
        error={error}
        onErrorChange={setError}
        onPreparePayment={mockPreparePayment}
      />
    </>
  );
};

const pay = async (details = checkout) => {
  render(<TestPaymentForm details={details} />);
  if (details === checkout) await screen.findByText('valid');
  fireEvent.click(screen.getByRole('button', { name: 'payNow' }));
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  mockSubmit.mockResolvedValue({ selectedPaymentMethod: 'card' });
  mockPreparePayment.mockResolvedValue('secret_1');
  mockConfirmPayment.mockResolvedValue({});
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe('StripePaymentForm', () => {
  test('checks the card, creates the order and then charges', async () => {
    await pay();

    await waitFor(() =>
      expect(mockConfirmPayment).toHaveBeenCalledExactlyOnceWith({
        elements,
        clientSecret: 'secret_1',
        confirmParams: {
          return_url: `${window.location.origin}/checkout/success`,
        },
      }),
    );
    expect(mockSubmit).toHaveBeenCalledBefore(mockPreparePayment);
    expect(mockPreparePayment).toHaveBeenCalledBefore(mockConfirmPayment);
  });

  test('pays once when the button is clicked twice', async () => {
    await pay();
    fireEvent.click(screen.getByRole('button', { name: 'processing' }));

    await waitFor(() => expect(mockConfirmPayment).toHaveBeenCalled());
    expect(mockPreparePayment).toHaveBeenCalledTimes(1);
    expect(mockConfirmPayment).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'processing' })).toBeDisabled();
  });

  test('takes the customer to the first detail that is missing', async () => {
    await pay({ ...checkout, address: '' });

    await waitFor(() => expect(screen.getByLabelText('address')).toHaveFocus());
    expect(mockSubmit).not.toHaveBeenCalled();
    expect(mockPreparePayment).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
  });

  test('does not create an order for an incomplete card', async () => {
    mockSubmit.mockResolvedValue({ error: { message: 'Incomplete card' } });

    await pay();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Incomplete card',
    );
    expect(mockPreparePayment).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
  });

  test('does not charge the card when the order could not be created', async () => {
    mockPreparePayment.mockResolvedValue(null);

    await pay();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled(),
    );
    expect(mockPreparePayment).toHaveBeenCalledTimes(1);
    expect(mockConfirmPayment).not.toHaveBeenCalled();
  });

  test('shows why the bank declined the card and lets the customer try again', async () => {
    mockConfirmPayment.mockResolvedValueOnce({
      error: { message: 'Your card was declined.' },
    });

    await pay();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your card was declined.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'payNow' }));

    await waitFor(() => expect(mockConfirmPayment).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('opens the confirmation when an earlier attempt had already been paid', async () => {
    mockConfirmPayment.mockResolvedValue({
      error: {
        message: 'This payment has already succeeded.',
        payment_intent: { id: 'pi_1', status: 'succeeded' },
      },
    });

    await pay();

    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledExactlyOnceWith({
        pathname: '/checkout/success',
        query: { payment_intent: 'pi_1' },
      }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('explains an unexpected failure', async () => {
    mockConfirmPayment.mockRejectedValue(new TypeError('Failed to fetch'));

    await pay();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'error.unexpected',
    );
    expect(screen.getByRole('button', { name: 'payNow' })).toBeEnabled();
  });
});
