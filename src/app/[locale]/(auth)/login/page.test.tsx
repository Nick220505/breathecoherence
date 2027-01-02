import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import LoginPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'LoginPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./components/login-form', () => ({
  LoginForm: () => <form aria-label="login" />,
}));

afterEach(() => {
  cleanup();
});

describe('LoginPage', () => {
  test('explains what the form is for', async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await LoginPage()}
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Sign In')).toBeVisible();
    expect(screen.getByText('Access your account')).toBeVisible();
    expect(screen.getByRole('form', { name: 'login' })).toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Sign In',
      description: 'Access your account',
    });
  });
});
