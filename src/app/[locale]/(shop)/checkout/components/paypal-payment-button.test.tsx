import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { PayPalPaymentButton } from './paypal-payment-button';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@paypal/react-paypal-js', () => ({
  usePayPalScriptReducer: () => [{ isPending: false }],
  PayPalButtons: () => <div data-testid="paypal-buttons">PayPal</div>,
}));

describe('PayPalPaymentButton', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders paypal buttons when form is valid', () => {
    render(
      <PayPalPaymentButton
        finalTotal={100}
        watch={() => ({
          email: 'test@example.com',
          name: 'Test',
          address: '123 St',
          city: 'City',
          state: 'CA',
          postalCode: '12345',
        })}
        isFormValid={true}
      />,
    );
    expect(screen.getByTestId('paypal-buttons')).toBeInTheDocument();
  });

  test('shows complete form message when form is invalid', () => {
    render(
      <PayPalPaymentButton
        finalTotal={100}
        watch={() => ({
          email: '',
          name: '',
          address: '',
          city: '',
          state: '',
          postalCode: '',
        })}
        isFormValid={false}
      />,
    );
    expect(screen.getByText('completeForm')).toBeInTheDocument();
  });
});
