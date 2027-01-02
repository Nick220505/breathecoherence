import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import { AuthCard } from './auth-card';

afterEach(cleanup);

describe('AuthCard', () => {
  test('presents a form with its title and its description', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <AuthCard title="Sign In" description="Access your account">
          <button>Continue</button>
        </AuthCard>
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sign In' }),
    ).toBeVisible();
    expect(screen.getByText('Access your account')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeVisible();
    expect(screen.getByText(en.AuthCard.tagline)).toBeInTheDocument();
  });
});
