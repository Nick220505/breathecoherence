import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi, beforeEach } from 'vitest';

import { OrdersCard } from './orders-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/orders/service', () => ({
  orderService: {
    getCount: vi.fn().mockResolvedValue(15),
  },
}));

describe('OrdersCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders order count', async () => {
    const { orderService } = await import('@/features/orders/service');
    vi.mocked(orderService.getCount).mockResolvedValue(20);

    const Component = await OrdersCard();
    render(Component);

    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('ordersLabel')).toBeInTheDocument();
  });
});
