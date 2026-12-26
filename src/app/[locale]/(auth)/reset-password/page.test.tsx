import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ResetPasswordPage, { generateMetadata } from './page';

const { mockRedirect } = vi.hoisted(() => ({ mockRedirect: vi.fn() }));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'ResetPasswordPage') =>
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
vi.mock('./components/reset-password-form', () => ({
  ResetPasswordForm: ({ email }: { email: string }) => (
    <p>new password for {email}</p>
  ),
}));

const openPage = async (searchParams: { email?: string | string[] }) =>
  render(
    await ResetPasswordPage({
      params: Promise.resolve({ locale: 'en' }),
      searchParams: Promise.resolve(searchParams),
    }),
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ResetPasswordPage', () => {
  test('asks for the new password of the account in the address', async () => {
    await openPage({ email: 'camila@example.com' });

    expect(screen.getByText('Reset Password')).toBeVisible();
    expect(
      screen.getByText('new password for camila@example.com'),
    ).toBeVisible();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  test.each([
    {},
    { email: '' },
    { email: ['camila@example.com', 'ana@example.com'] },
  ])(
    'asks for the email first when the address is %o',
    async (searchParams) => {
      await openPage(searchParams);

      expect(mockRedirect).toHaveBeenCalledWith({
        href: '/forgot-password',
        locale: 'en',
      });
      expect(screen.queryByText(/new password for/)).not.toBeInTheDocument();
    },
  );

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Reset Password',
      description: 'Choose a new password for your account',
    });
  });
});
