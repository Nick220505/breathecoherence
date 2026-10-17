import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { OrderStatusTooltip } from './order-status-tooltip';

// Polyfill ResizeObserver for Radix UI
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('OrderStatusTooltip', () => {
  test('renders nothing when not active', () => {
    const { container } = render(
      <OrderStatusTooltip active={false} payload={[]} />,
    );

    expect(container.firstChild).toBeNull();
  });

  test('renders tooltip with payload', () => {
    const mockPayload = [
      {
        payload: {
          status: 'PAID',
          count: 10,
          percentage: '50.0',
          fill: 'var(--status-paid-accent)',
          translatedStatus: 'Paid',
        },
      },
    ];

    render(<OrderStatusTooltip active={true} payload={mockPayload} />);

    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('orderCount')).toBeInTheDocument();
  });
});
