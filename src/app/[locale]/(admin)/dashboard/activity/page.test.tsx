import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { activityService } from '@/features/activity/service';
import en from '@/messages/en.json';

import ActivityPage, { generateMetadata } from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'ActivityPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
  }: {
    href: { pathname: string; query: { page: number } };
    children: React.ReactNode;
  }) => <a href={`${href.pathname}?page=${href.query.page}`}>{children}</a>,
  redirect: mockRedirect,
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/activity/service', () => ({
  activityService: { getPage: vi.fn() },
}));

const openPage = async (page?: string) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await ActivityPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({ page }),
      })}
    </NextIntlClientProvider>,
  );

describe('ActivityPage', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });
    vi.mocked(activityService.getPage).mockResolvedValue({
      items: [
        {
          id: 'entry-1',
          action: 'PRODUCT_PRICE_CHANGED',
          staffId: 'staff-1',
          staffName: 'Alex Staff',
          entityId: 'product-1',
          entityName: 'Lavender candle',
          previousValue: '1250',
          newValue: '1500',
          createdAt: new Date('2026-12-01T15:00:00.000Z'),
        },
      ],
      page: 2,
      pageCount: 3,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows the changes of the requested page and the way to the others', async () => {
    await openPage('2');

    expect(activityService.getPage).toHaveBeenCalledWith(2);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Activity' }),
    ).toBeVisible();
    expect(screen.getByRole('row', { name: /Alex Staff/ })).toHaveTextContent(
      'Lavender candle$12.50$15.00',
    );
    expect(screen.getByText('Page 2 of 3')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/dashboard/activity?page=1',
    );
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/dashboard/activity?page=3',
    );
  });

  test.each([undefined, 'last', '-1'])(
    'opens the first page when the address asks for %s',
    async (page) => {
      await openPage(page);

      expect(activityService.getPage).toHaveBeenCalledWith(1);
    },
  );

  test('sends an employee back to the dashboard without loading the changes', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    await openPage();

    expect(mockRedirect).toHaveBeenCalledWith({
      href: '/dashboard',
      locale: 'en',
    });
    expect(activityService.getPage).not.toHaveBeenCalled();
  });

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'Activity' });
  });
});
