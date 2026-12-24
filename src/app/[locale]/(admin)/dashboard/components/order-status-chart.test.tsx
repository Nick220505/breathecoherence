import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { dashboardService } from '@/features/dashboard/service';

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
    getOrderStatusData: vi.fn(),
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
    vi.mocked(dashboardService.getOrderStatusData).mockResolvedValue([
      { status: 'PENDING', count: 5 },
      { status: 'PAID', count: 10 },
    ]);
    const component = await OrderStatusChart();
    render(component);
    expect(screen.getByText('status.pending')).toBeInTheDocument();
    expect(screen.getByText('status.paid')).toBeInTheDocument();
    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    expect(screen.queryByText('noOrders')).not.toBeInTheDocument();
  });

  test('explains that there are no orders in place of an empty chart', async () => {
    vi.mocked(dashboardService.getOrderStatusData).mockResolvedValue([
      { status: 'PENDING', count: 0 },
      { status: 'PAID', count: 0 },
    ]);
    render(await OrderStatusChart());

    expect(screen.getByText('noOrders')).toBeInTheDocument();
    expect(screen.queryByTestId('pie-chart')).not.toBeInTheDocument();
  });
});
