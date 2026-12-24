import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { OrderStateBadge } from './order-state-badge';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const paidWithoutStockAt = new Date('2026-01-01T00:00:00Z');

afterEach(cleanup);

describe('OrderStateBadge', () => {
  test.each<{
    order: React.ComponentProps<typeof OrderStateBadge>['order'];
    label: string;
  }>([
    {
      order: {
        status: 'PENDING',
        paymentMethod: 'CARD',
        paidWithoutStockAt: null,
      },
      label: 'paymentIncomplete',
    },
    {
      order: {
        status: 'PENDING',
        paymentMethod: 'PAYPAL',
        paidWithoutStockAt,
      },
      label: 'paidWithoutStock',
    },
    {
      order: {
        status: 'PENDING',
        paymentMethod: 'PHYSICAL',
        paidWithoutStockAt: null,
      },
      label: 'status.pending',
    },
    {
      order: { status: 'PAID', paymentMethod: 'CARD', paidWithoutStockAt },
      label: 'status.paid',
    },
  ])('shows $label', ({ order, label }) => {
    render(<OrderStateBadge order={order} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
