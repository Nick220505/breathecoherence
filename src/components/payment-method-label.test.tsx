import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { paymentMethodEnum } from '@/features/orders/schema';

import { PaymentMethodLabel } from './payment-method-label';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('PaymentMethodLabel', () => {
  test.each(paymentMethodEnum.enumValues)(
    'renders the label for %s',
    (paymentMethod) => {
      render(<PaymentMethodLabel paymentMethod={paymentMethod} />);

      expect(
        screen.getByText(`method.${paymentMethod.toLowerCase()}`),
      ).toBeInTheDocument();
    },
  );

  test('explains that older orders have no payment method', () => {
    render(<PaymentMethodLabel paymentMethod={null} />);

    expect(screen.getByText('notRecorded')).toBeInTheDocument();
  });
});
