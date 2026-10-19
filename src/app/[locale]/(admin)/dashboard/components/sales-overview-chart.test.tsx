import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { SalesOverviewChart } from './sales-overview-chart';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
  getLocale: () => 'en',
}));

vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getSalesOverviewData: () => [
      { date: '2024-01-01', revenueCents: 10_000, orders: 1 },
      { date: '2024-01-02', revenueCents: 20_000, orders: 2 },
    ],
  },
}));

vi.mock('./sales-overview-bar-chart', () => ({
  SalesOverviewBarChart: () => <div data-testid="bar-chart">Chart</div>,
}));

describe('SalesOverviewChart', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders sales overview chart', async () => {
    const component = await SalesOverviewChart();
    render(component);
    expect(screen.getByText('totalRevenue')).toBeInTheDocument();
    expect(screen.getByText('$300.00')).toBeInTheDocument();
  });
});
