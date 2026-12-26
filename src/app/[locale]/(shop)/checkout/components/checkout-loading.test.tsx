import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import { CheckoutLoading } from './checkout-loading';

afterEach(() => {
  cleanup();
});

describe('CheckoutLoading', () => {
  test('announces that the checkout is not ready and offers nothing to press', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={en}>
        <CheckoutLoading />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Secure Checkout' }),
    ).toBeVisible();
    expect(container.firstElementChild).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
