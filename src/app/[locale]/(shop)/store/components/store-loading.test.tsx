import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { StoreLoading } from './store-loading';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('StoreLoading', () => {
  test('keeps the place of the products without claiming that there are none', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={en}>
        <StoreLoading />
      </NextIntlClientProvider>,
    );

    expect(
      container.querySelectorAll('[data-slot="product-skeleton"]').length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByText(en.StoreContent.noProducts),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});
