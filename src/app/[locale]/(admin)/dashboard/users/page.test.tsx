import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { userService } from '@/features/users/service';
import en from '@/messages/en.json';

import UsersPage, { generateMetadata } from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'UsersPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  redirect: mockRedirect,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/auth-client', () => ({ authClient: {} }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/users/service', () => ({
  userService: { getPage: vi.fn() },
}));

const openPage = async (page?: string) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await UsersPage({
        params: Promise.resolve({ locale: 'en' }),
        searchParams: Promise.resolve({ page }),
      })}
    </NextIntlClientProvider>,
  );

describe('UsersPage', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });
    vi.mocked(userService.getPage).mockResolvedValue({
      items: [
        {
          id: 'user-1',
          name: 'Camila Customer',
          email: 'camila@example.com',
          role: 'USER',
          banned: false,
          banReason: null,
          createdAt: new Date('2026-12-01T15:00:00.000Z'),
          updatedAt: new Date('2026-12-01T15:00:00.000Z'),
        },
      ],
      page: 1,
      pageCount: 1,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  test('shows the people and lets an admin add another', async () => {
    await openPage();

    expect(
      screen.getByRole('heading', { level: 1, name: 'User Management' }),
    ).toBeVisible();
    expect(
      screen.getByRole('row', { name: /Camila Customer/ }),
    ).toHaveTextContent('camila@example.com');
    expect(screen.getByRole('button', { name: 'Add User' })).toBeEnabled();
    expect(
      screen.queryByRole('navigation', { name: 'Pages' }),
    ).not.toBeInTheDocument();
  });

  test('asks for the page of the address', async () => {
    await openPage('3');

    expect(userService.getPage).toHaveBeenCalledWith(3);
  });

  test('sends an employee back to the dashboard without loading the people', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    await openPage();

    expect(mockRedirect).toHaveBeenCalledWith({
      href: '/dashboard',
      locale: 'en',
    });
    expect(userService.getPage).not.toHaveBeenCalled();
  });

  test('names the browser tab', async () => {
    expect(await generateMetadata()).toEqual({ title: 'User Management' });
  });
});
