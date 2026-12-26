import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { AuthCard } from './auth-card';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('AuthCard', () => {
  test('frames a form with its title and a way back to the store', () => {
    render(
      <AuthCard title="Sign In" description="Access your account">
        <button>Continue</button>
      </AuthCard>,
    );

    expect(screen.getByText('Sign In')).toBeVisible();
    expect(screen.getByText('Access your account')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Breathe Coherence' }),
    ).toHaveAttribute('href', '/');
  });

  test('leaves the description out when there is no title', () => {
    render(
      <AuthCard description="Access your account">
        <p>Loading</p>
      </AuthCard>,
    );

    expect(screen.getByText('Loading')).toBeVisible();
    expect(screen.queryByText('Access your account')).not.toBeInTheDocument();
  });
});
