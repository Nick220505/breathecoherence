import { zodResolver } from '@hookform/resolvers/zod';
import { loadStripe } from '@stripe/stripe-js';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { type Checkout, checkoutSchema } from '@/features/orders/validators';

import { CheckoutPaymentMethod } from './checkout-payment-method';

interface MockElementsProps {
  children: React.ReactNode;
  options: object;
}

const mockUseLocale = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY = 'pk_test_123';
  return vi.fn(() => 'en');
});

vi.mock('next-intl', () => ({
  hasLocale: () => true,
  useLocale: () => mockUseLocale(),
  useTranslations: () => (key: string) => key,
}));

const mockTheme = vi.hoisted(() => vi.fn((): string | undefined => 'light'));

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: mockTheme() }),
}));

vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));

vi.mock('@stripe/react-stripe-js', () => ({
  Elements: ({ children, options }: MockElementsProps) => (
    <div data-testid="elements" data-options={JSON.stringify(options)}>
      {children}
    </div>
  ),
}));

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
      cardPaymentError={null}
      onCardPaymentErrorChange={vi.fn()}
      onPrepareCardPayment={vi.fn()}
      form={form}
      isCalculatingTax={false}
      taxError={null}
      onTaxRetry={vi.fn()}
      items={[]}
      totalCents={2119}
      paymentMethod="card"
      onPaymentMethodChange={onPaymentMethodChange}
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

    fireEvent.click(screen.getByText('paypal'));

    expect(onPaymentMethodChange).toHaveBeenCalledWith(
      'paypal',
      expect.anything(),
    );
  });

  test('loads Stripe in the language of the site', () => {
    mockUseLocale.mockReturnValue('es');
    render(<TestCheckoutPaymentMethod />);

    expect(loadStripe).toHaveBeenCalledWith('pk_test_123', { locale: 'es' });
  });

  test('shows the card form with the current total before the details are filled in', () => {
    mockUseLocale.mockReturnValue('en');
    render(<TestCheckoutPaymentMethod />);

    expect(screen.getByTestId('stripe-payment-form')).toBeInTheDocument();
    expect(
      JSON.parse(screen.getByTestId('elements').dataset.options ?? ''),
    ).toMatchObject({
      mode: 'payment',
      amount: 2119,
      currency: 'usd',
      locale: 'en',
      appearance: { theme: 'stripe' },
    });
  });

  test.each([
    { siteTheme: 'dark', formTheme: 'night' },
    { siteTheme: 'light', formTheme: 'stripe' },
    { siteTheme: undefined, formTheme: 'stripe' },
  ])(
    'draws the card form as $formTheme when the site is $siteTheme',
    ({ siteTheme, formTheme }) => {
      mockTheme.mockReturnValue(siteTheme);
      render(<TestCheckoutPaymentMethod />);

      expect(
        JSON.parse(screen.getByTestId('elements').dataset.options ?? ''),
      ).toMatchObject({ appearance: { theme: formTheme } });
    },
  );

  test('leaves the paypal global free for the PayPal SDK', () => {
    render(<TestCheckoutPaymentMethod />);

    expect(document.getElementById('paypal')).toBeNull();
    expect('paypal' in window).toBe(false);
  });
});
