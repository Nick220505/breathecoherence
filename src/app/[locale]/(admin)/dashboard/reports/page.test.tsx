import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { dashboardService } from '@/features/dashboard/service';

import ReportsPage from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: () =>
    Promise.resolve((key: string, values?: Record<string, string>) =>
      values ? `${key} ${Object.values(values).join(' - ')}` : key,
    ),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getReportData: vi.fn(),
    getServiceDemandData: vi.fn(),
  },
}));
vi.mock('./components/monthly-totals-table', () => ({
  MonthlyTotalsTable: () => null,
}));
vi.mock('./components/report-period-form', () => ({
  ReportPeriodForm: () => null,
}));
vi.mock('./components/service-demand-chart', () => ({
  ServiceDemandChart: () => null,
}));
vi.mock('./components/revenue-chart', () => ({ RevenueChart: () => null }));
vi.mock('./components/sales-history-table', () => ({
  SalesHistoryTable: () => null,
}));

afterEach(() => {
  cleanup();
});

describe('ReportsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(dashboardService.getReportData).mockResolvedValue({
      startDate: '2026-01-01',
      endDate: '2026-01-31',
      totals: {
        subtotalCents: 10_000,
        taxCents: 600,
        totalCents: 10_600,
        appointmentsCents: 5000,
      },
      monthlyTotals: [],
      categories: [],
      revenueChart: { granularity: 'day', points: [] },
      salesHistory: [],
    });
    vi.mocked(dashboardService.getServiceDemandData).mockResolvedValue([]);
  });

  test.each([
    ['a signed out visitor', null],
    ['a customer', { user: { role: 'USER' } }],
    ['a therapist', { user: { role: 'THERAPIST' } }],
  ])('redirects %s without loading the report', async (_visitor, session) => {
    mockGetSession.mockResolvedValue(session);

    await ReportsPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve({}),
    });

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'en' });
    expect(dashboardService.getReportData).not.toHaveBeenCalled();
  });

  test.each(['ADMIN', 'EMPLOYEE'])('shows the report to %s', async (role) => {
    mockGetSession.mockResolvedValue({ user: { role } });

    render(
      await ReportsPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({}),
      }),
    );

    for (const figure of ['$100.00', '$6.00', '$106.00', '$50.00']) {
      expect(screen.getByText(figure)).toBeInTheDocument();
    }
    expect(
      screen.getByText('coveredDates Jan 1, 2026 - Jan 31, 2026'),
    ).toBeInTheDocument();
    expect(screen.getByText('orderDateNotice')).toBeInTheDocument();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test.each([
    [{}, { period: 'last-12-months' }],
    [{ period: 'last-month' }, { period: 'last-month' }],
    [
      { period: 'custom', from: '2026-01-01', to: '2026-01-31' },
      { period: 'custom', from: '2026-01-01', to: '2026-01-31' },
    ],
  ])('loads the period of the address %j', async (searchParams, filter) => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });

    render(
      await ReportsPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve(searchParams),
      }),
    );

    expect(dashboardService.getReportData).toHaveBeenCalledWith(filter, 'en');
    expect(screen.queryByText('invalidPeriod')).not.toBeInTheDocument();
  });

  test('explains an invalid period and shows the last twelve months', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });

    render(
      await ReportsPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({ period: 'custom', from: 'yesterday' }),
      }),
    );

    expect(screen.getByText('invalidPeriod')).toBeInTheDocument();
    expect(dashboardService.getReportData).toHaveBeenCalledWith(
      { period: 'last-12-months' },
      'en',
    );
  });
});
