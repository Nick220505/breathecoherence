import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { NavigationItems } from './navigation-items';

const { mockUsePathname } = vi.hoisted(() => ({ mockUsePathname: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'NavigationItems') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));

vi.mock('@/i18n/navigation', () => ({
  usePathname: mockUsePathname,
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock('./admin-dashboard-link', () => ({
  AdminDashboardLink: () => <a href="#dashboard">Dashboard</a>,
}));

const getLinkNames = () =>
  screen.getAllByRole('link').map((link) => link.textContent);

beforeEach(() => {
  mockUsePathname.mockReturnValue('/');
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('NavigationItems', () => {
  test('links to the store, the appointments and the dashboard', async () => {
    render(await NavigationItems({}));

    expect(getLinkNames()).toEqual(['Store', 'Appointments', 'Dashboard']);
    expect(screen.getByRole('link', { name: 'Store' })).toHaveAttribute(
      'href',
      '/store',
    );
    expect(screen.getByRole('link', { name: 'Appointments' })).toHaveAttribute(
      'href',
      '/therapeutic-appointments',
    );
    expect(screen.queryByRole('link', { current: true })).toBeNull();
  });

  test('shows the categories below the store', async () => {
    render(await NavigationItems({ categories: <a href="#one">Crystals</a> }));

    expect(getLinkNames()).toEqual([
      'Store',
      'Crystals',
      'Appointments',
      'Dashboard',
    ]);
  });

  test.each([
    ['/store', 'Store'],
    ['/store/product/[id]', 'Store'],
    ['/store/custom-blend', 'Store'],
    ['/therapeutic-appointments', 'Appointments'],
  ])('marks the section of %s', async (pathname, name) => {
    mockUsePathname.mockReturnValue(pathname);
    render(await NavigationItems({}));

    expect(screen.getByRole('link', { current: true })).toHaveTextContent(name);
  });
});
