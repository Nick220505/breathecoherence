import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { getSharedMessages } from '@/i18n/client-messages';
import en from '@/messages/en.json';

import { DashboardFrame } from './dashboard-frame';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getMessages: () => Promise.resolve(en),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  redirect: mockRedirect,
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('./sidebar', () => ({ Sidebar: () => null }));

const SidebarNav = () => {
  const t = useTranslations('SidebarNav');
  return <p>{t('products')}</p>;
};

const openDashboard = async () =>
  render(
    <NextIntlClientProvider locale="en" messages={getSharedMessages(en)}>
      {await DashboardFrame({ children: <SidebarNav /> })}
    </NextIntlClientProvider>,
  );

describe('DashboardFrame', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('gives the page the texts that only the dashboard receives', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    await openDashboard();

    expect(screen.getByText(en.SidebarNav.products)).toBeVisible();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test.each([
    { person: 'a visitor', session: null, href: '/login' },
    {
      person: 'an employee who still has to set up the second step',
      session: { user: { role: 'EMPLOYEE' }, isTwoStepSetupPending: true },
      href: '/account',
    },
    {
      person: 'a customer',
      session: { user: { role: 'USER' }, isTwoStepSetupPending: false },
      href: '/',
    },
  ])('sends $person to $href', async ({ session, href }) => {
    mockGetSession.mockResolvedValue(session);

    await openDashboard();

    expect(mockRedirect).toHaveBeenCalledExactlyOnceWith({
      href,
      locale: 'en',
    });
    expect(screen.queryByText(en.SidebarNav.products)).not.toBeInTheDocument();
  });
});
