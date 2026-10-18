import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { OrderStatusBadge } from './order-status-badge';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('OrderStatusBadge', () => {
  afterEach(() => {
    cleanup();
  });

  test.each(['PENDING', 'PAID', 'SHIPPED', 'RETURNED'] as const)(
    'renders the label for the %s status',
    (status) => {
      render(<OrderStatusBadge status={status} />);

      expect(
        screen.getByText(`status.${status.toLowerCase()}`),
      ).toBeInTheDocument();
    },
  );

  test('applies the paid color', () => {
    render(<OrderStatusBadge status="PAID" />);

    expect(screen.getByText('status.paid')).toHaveClass('bg-status-paid');
  });

  test('applies the returned color', () => {
    render(<OrderStatusBadge status="RETURNED" />);

    expect(screen.getByText('status.returned')).toHaveClass(
      'bg-status-returned',
    );
  });

  test('merges a custom class name', () => {
    render(<OrderStatusBadge status="PAID" className="mx-auto" />);

    expect(screen.getByText('status.paid')).toHaveClass('mx-auto');
    expect(screen.getByText('status.paid')).toHaveClass('bg-status-paid');
  });
});
