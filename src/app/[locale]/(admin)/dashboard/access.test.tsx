import { afterEach, describe, expect, test, vi } from 'vitest';

import { userRoles } from '@/features/auth/permissions';
import type { UserRole } from '@/features/auth/types';

import ActivityPage from './activity/page';
import CategoriesPage from './categories/page';
import { DashboardFrame } from './components/dashboard-frame';
import OrdersPage from './orders/page';
import DashboardPage from './page';
import ProductsPage from './products/page';
import ReportsPage from './reports/page';
import UsersPage from './users/page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: vi.fn() }));
vi.mock('@/features/jobs/service', () => ({ jobService: {} }));
vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getMessages: () => Promise.resolve({}),
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: () => null,
  redirect: mockRedirect,
  usePathname: vi.fn(),
  useRouter: vi.fn(),
}));
vi.mock('@/lib/auth-client', () => ({ authClient: {} }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));

const page = { items: [], page: 1, pageCount: 1 };
vi.mock('@/features/activity/service', () => ({
  activityService: { getPage: () => page },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getPage: () => page },
}));
vi.mock('@/features/users/service', () => ({
  userService: { getPage: () => page },
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: { getAll: () => [] },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getAll: () => [] },
}));
vi.mock('@/features/appointments/service', () => ({ appointmentService: {} }));
vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getReportData: () => ({
      totals: {},
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      months: [],
    }),
    getServiceDemandData: () => [],
  },
}));

const props = {
  params: Promise.resolve({ locale: 'en' }),
  searchParams: Promise.resolve({}),
};
const staff: UserRole[] = ['EMPLOYEE', 'ADMIN'];

const pages: [string, () => Promise<unknown>, UserRole[]][] = [
  ['the frame', () => DashboardFrame({ children: null }), staff],
  ['the home page', DashboardPage, staff],
  ['the products', ProductsPage, staff],
  ['the categories', CategoriesPage, staff],
  ['the orders', () => OrdersPage(props), staff],
  ['the reports', () => ReportsPage(props), staff],
  ['the people', () => UsersPage(props), ['ADMIN']],
  ['the activity', () => ActivityPage(props), ['ADMIN']],
];

const openAs = async (open: () => Promise<unknown>, role?: UserRole) => {
  mockRedirect.mockClear();
  mockGetSession.mockResolvedValue(role ? { user: { id: '1', role } } : null);
  await open();
  return mockRedirect.mock.calls.length === 0;
};

describe('who can open each page of the dashboard', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  test.each(pages)('%s', async (_name, open, allowedRoles) => {
    const acceptedRoles: UserRole[] = [];
    for (const role of userRoles) {
      if (await openAs(open, role)) acceptedRoles.push(role);
    }

    expect(acceptedRoles).toEqual(allowedRoles);
    expect(await openAs(open)).toBe(false);
  });
});
