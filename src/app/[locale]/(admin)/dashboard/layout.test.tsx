import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { getSharedMessages } from '@/i18n/client-messages';
import en from '@/messages/en.json';

import { SidebarHeader } from './components/sidebar-header';
import DashboardLayout, { metadata } from './layout';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getMessages: () => Promise.resolve(en),
  getTranslations: (namespace: 'DashboardLayout') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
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
vi.mock('./components/sidebar', () => ({ Sidebar: () => null }));
vi.mock('./components/mobile-sidebar', () => ({
  MobileSidebar: () => <a href="#orders">Orders</a>,
}));

const openDashboard = async () =>
  render(
    <NextIntlClientProvider locale="en" messages={getSharedMessages(en)}>
      {await DashboardLayout({ children: <SidebarHeader /> })}
    </NextIntlClientProvider>,
  );

describe('DashboardLayout', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('gives the page the texts that only the dashboard receives', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    await openDashboard();

    expect(screen.getByRole('main')).toHaveTextContent(en.SidebarHeader.panel);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test('opens and closes the navigation of a small screen', async () => {
    const user = userEvent.setup();
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });
    await openDashboard();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Open navigation menu' }),
    );

    expect(
      await screen.findByRole('dialog', { name: 'Navigation Menu' }),
    ).toHaveAccessibleDescription('Admin panel navigation links');
    expect(screen.getByRole('link', { name: 'Orders' })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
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
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  test('stays out of the search engines', () => {
    expect(metadata.robots).toEqual({ index: false });
  });
});
