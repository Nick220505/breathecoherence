import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { StripePaymentForm } from './stripe-payment-form';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('@/i18n/navigation', () => ({
  getPathname: () => '/checkout/success',
}));

vi.mock('@stripe/react-stripe-js', () => ({
  useStripe: () => ({ confirmPayment: vi.fn() }),
  useElements: () => ({}),
  PaymentElement: () => <div data-testid="payment-element">Payment</div>,
}));

describe('StripePaymentForm', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders stripe payment form', () => {
    render(<StripePaymentForm />);
    expect(screen.getByTestId('payment-element')).toBeInTheDocument();
  });
});
