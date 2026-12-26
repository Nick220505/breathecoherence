import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { CheckoutGuestNotice } from './checkout-guest-notice';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('CheckoutGuestNotice', () => {
  test('tells a visitor that the cart is safe and how to continue', () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <CheckoutGuestNotice />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sign in to buyYou need an account to pay. Your cart will be saved.',
    );
    expect(screen.getByRole('link', { name: 'Sign In' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(
      screen.getByRole('link', { name: 'Create Account' }),
    ).toHaveAttribute('href', '/register');
  });
});
