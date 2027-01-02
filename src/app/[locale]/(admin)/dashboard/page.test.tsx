import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import DashboardPage, { generateMetadata } from './page';

const {
  mockAfter,
  mockGetSession,
  mockRedirect,
  mockReportMissedJobs,
  ordersQuery,
} = vi.hoisted(() => ({
  mockAfter: vi.fn(),
  mockReportMissedJobs: vi.fn(),
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
  ordersQuery: { current: Promise.resolve() },
}));

vi.mock('next/server', () => ({ after: mockAfter }));
vi.mock('@/features/jobs/service', () => ({
  jobService: { reportMissedJobs: mockReportMissedJobs },
}));
vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'DashboardPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('./components/products-card', () => ({
  ProductsCard: () => <p>products</p>,
}));
vi.mock('./components/categories-card', () => ({
  CategoriesCard: () => <p>categories</p>,
}));
vi.mock('./components/orders-card', () => ({
  OrdersCard: () => {
    use(ordersQuery.current);
    return <p>orders</p>;
  },
}));
vi.mock('./components/users-card', () => ({ UsersCard: () => <p>people</p> }));
vi.mock('./components/appointments-card', () => ({
  AppointmentsCard: () => <p>appointments</p>,
}));
vi.mock('./components/sales-overview-chart', () => ({
  SalesOverviewChart: () => <p>sales</p>,
}));
vi.mock('./components/order-status-chart', () => ({
  OrderStatusChart: () => <p>order status</p>,
}));
vi.mock('./components/product-stock-chart', () => ({
  ProductStockChart: () => <p>stock</p>,
}));
vi.mock('./components/recent-activity-chart', () => ({
  RecentActivityChart: () => <p>recent activity</p>,
}));
vi.mock('./components/dashboard-card-skeleton', () => ({
  DashboardCardSkeleton: () => <p>loading card</p>,
}));

const summaries = [
  'products',
  'categories',
  'people',
  'appointments',
  'sales',
  'order status',
  'stock',
  'recent activity',
];

describe('DashboardPage', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows the other summaries while a slow one is still loading', async () => {
    ordersQuery.current = new Promise(() => {});

    render(await DashboardPage());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Dashboard' }),
    ).toBeVisible();
    for (const summary of summaries) {
      expect(screen.getByText(summary)).toBeVisible();
    }
    expect(screen.getAllByText('loading card')).toHaveLength(1);
    expect(screen.queryByText('orders')).not.toBeInTheDocument();
  });

  test('looks for late scheduled jobs after the page is sent', async () => {
    render(await DashboardPage());
    expect(mockReportMissedJobs).not.toHaveBeenCalled();

    await mockAfter.mock.lastCall?.[0]();

    expect(mockReportMissedJobs).toHaveBeenCalledOnce();
  });

  test('sends a customer to the store', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'USER' } });

    render(await DashboardPage());

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'en' });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Dashboard',
      description: 'Manage your products and inventory',
    });
  });
});
