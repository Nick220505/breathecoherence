import { zodResolver } from '@hookform/resolvers/zod';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { type Checkout, checkoutSchema } from '@/features/orders/validators';

import { CheckoutPaymentMethod } from './checkout-payment-method';

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
});

vi.mock('next-intl', () => ({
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
      clientSecret={undefined}
      cardPaymentError={null}
      form={form}
      items={[]}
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

  test('leaves the paypal global free for the PayPal SDK', () => {
    render(<TestCheckoutPaymentMethod />);

    expect(document.getElementById('paypal')).toBeNull();
    expect('paypal' in window).toBe(false);
  });
});
