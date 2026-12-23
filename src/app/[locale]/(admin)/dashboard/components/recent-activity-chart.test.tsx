import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { RecentActivityChart } from './recent-activity-chart';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
  getLocale: () => 'en',
}));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getRecentActivityData: () => [
      {
        type: 'order',
        id: '1',
        createdAt: new Date().toISOString(),
        actorEmail: 'test@example.com',
        order: {
          status: 'PENDING',
          paymentMethod: 'PAYPAL',
          paidWithoutStockAt: new Date(),
        },
        amountCents: 10_000,
      },
      {
        type: 'user',
        id: '2',
        createdAt: new Date().toISOString(),
        actorEmail: 'user@example.com',
      },
    ],
  },
}));

describe('RecentActivityChart', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders recent activity chart', async () => {
    const component = await RecentActivityChart();
    render(component);
    expect(screen.getByText('newOrder')).toBeInTheDocument();
    expect(screen.getByText('newUser')).toBeInTheDocument();
    expect(screen.getByText('paidWithoutStock')).toBeInTheDocument();
  });
});
