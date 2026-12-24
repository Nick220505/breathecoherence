import { zodResolver } from '@hookform/resolvers/zod';
import { loadStripe } from '@stripe/stripe-js';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { type Checkout, checkoutSchema } from '@/features/orders/validators';

import { CheckoutPaymentMethod } from './checkout-payment-method';

const mockUseLocale = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  return vi.fn(() => 'en');
});

vi.mock('next-intl', () => ({
  hasLocale: () => true,
  useLocale: () => mockUseLocale(),
  useTranslations: () => (key: string) => key,
}));

vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));

vi.mock('./paypal-payment-button', () => ({
  PayPalPaymentButton: () => <div data-testid="paypal-payment-button" />,
}));

vi.mock('./stripe-payment-form', () => ({
  StripePaymentForm: () => <div data-testid="stripe-payment-form" />,
}));

const onPaymentMethodChange = vi.fn();

const TestCheckoutPaymentMethod = () => {
  const form = useForm<Checkout>({ resolver: zodResolver(checkoutSchema) });

  return (
    <CheckoutPaymentMethod
      cardPayment={undefined}
      cardPaymentError={null}
      cardPaymentNotice={null}
      form={form}
      items={[]}
      totalCents={0}
      paymentMethod="card"
      onPaymentMethodChange={onPaymentMethodChange}
      onRetryCardPayment={vi.fn()}
      physicalOrderError={null}
      onPlacePhysicalOrder={vi.fn()}
    />
  );
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CheckoutPaymentMethod', () => {
  test('selects a payment method through its label', () => {
    render(<TestCheckoutPaymentMethod />);

    fireEvent.click(screen.getByLabelText('paypal'));

    expect(onPaymentMethodChange).toHaveBeenCalledWith('paypal');
  });

  test('loads Stripe in the language of the site', () => {
    mockUseLocale.mockReturnValue('es');
    render(<TestCheckoutPaymentMethod />);

    expect(loadStripe).toHaveBeenCalledWith('pk_test_123', { locale: 'es' });
  });

  test('leaves the paypal global free for the PayPal SDK', () => {
    render(<TestCheckoutPaymentMethod />);

    expect(document.getElementById('paypal')).toBeNull();
    expect('paypal' in window).toBe(false);
  });
});
