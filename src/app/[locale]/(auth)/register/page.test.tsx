import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import RegisterPage, { generateMetadata } from './page';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'RegisterPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('./components/register-form', () => ({
  RegisterForm: () => <form aria-label="register" />,
}));

afterEach(() => {
  cleanup();
});

describe('RegisterPage', () => {
  test('explains what the form is for', async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await RegisterPage()}
      </NextIntlClientProvider>,
    );

    expect(screen.getByText('Create Account')).toBeVisible();
    expect(screen.getByText('Join our community')).toBeVisible();
    expect(screen.getByRole('form', { name: 'register' })).toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'Create Account',
      description: 'Join our community',
    });
  });
});
