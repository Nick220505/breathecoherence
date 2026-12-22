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
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/dashboard/service', () => ({
  dashboardService: { getReportData: vi.fn() },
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
      totalRevenueCents: 10_000,
      totalTaxCents: 600,
      dailyRevenue: [],
      monthlyRevenue: [],
      salesHistory: [],
    });
  });

  test.each([
    ['a signed out visitor', null],
    ['a customer', { user: { role: 'USER' } }],
    ['a therapist', { user: { role: 'THERAPIST' } }],
  ])('redirects %s without loading the report', async (_visitor, session) => {
    mockGetSession.mockResolvedValue(session);

    await ReportsPage();

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/', locale: 'en' });
    expect(dashboardService.getReportData).not.toHaveBeenCalled();
  });

  test.each(['ADMIN', 'EMPLOYEE'])('shows the report to %s', async (role) => {
    mockGetSession.mockResolvedValue({ user: { role } });

    render(await ReportsPage());

    expect(screen.getByText('$100.00')).toBeInTheDocument();
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
