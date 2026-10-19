import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { OrderStatusChart } from './order-status-chart';

vi.mock('next-intl/server', () => ({
  getLocale: () => 'en',
  getTranslations: () => (key: string) => key,
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getOrderStatusData: () => [
      { status: 'PENDING', count: 5 },
      { status: 'PAID', count: 10 },
    ],
  },
}));

vi.mock('./order-status-pie-chart', () => ({
  OrderStatusPieChart: () => <div data-testid="pie-chart">Chart</div>,
}));

describe('OrderStatusChart', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders order status chart', async () => {
    const component = await OrderStatusChart();
    render(component);
    expect(screen.getByText('status.pending')).toBeInTheDocument();
    expect(screen.getByText('status.paid')).toBeInTheDocument();
  });
});
