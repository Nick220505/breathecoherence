import { use } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ResetPasswordPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ResetPasswordPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./components/reset-password-content', () => ({
  ResetPasswordContent: ({
    searchParams,
  }: {
    searchParams: Promise<{ email: string }>;
  }) => <p>form of {use(searchParams).email}</p>,
}));

afterEach(cleanup);

describe('ResetPasswordPage', () => {
  test('shows its title until the address is read', async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await ResetPasswordPage({
          params: Promise.resolve({ locale: 'en' }),
          searchParams: new Promise(() => {}),
        })}
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Reset Password')).toBeVisible();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeVisible();
    expect(screen.queryByText(/form of/)).not.toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Reset Password',
      description: 'Choose a new password for your account',
    });
  });
});
