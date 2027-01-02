import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ForgotPasswordPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ForgotPasswordPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./components/forgot-password-form', () => ({
  ForgotPasswordForm: () => <form aria-label="forgot-password" />,
}));

afterEach(() => {
  cleanup();
});

describe('ForgotPasswordPage', () => {
  test('explains what the form is for', async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await ForgotPasswordPage()}
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Forgot Password')).toBeVisible();
    expect(
      screen.getByText(
        "Enter your email and we'll send you a code to reset your password",
      ),
    ).toBeVisible();
    expect(
      screen.getByRole('form', { name: 'forgot-password' }),
    ).toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Forgot Password',
      description:
        "Enter your email and we'll send you a code to reset your password",
    });
  });
});
