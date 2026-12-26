import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AccountNavigation } from './account-navigation';

const { mockUsePathname } = vi.hoisted(() => ({ mockUsePathname: vi.fn() }));

vi.mock('@/i18n/navigation', () => ({
  usePathname: mockUsePathname,
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

afterEach(cleanup);

describe('AccountNavigation', () => {
  test.each([
    { pathname: '/account', current: en.AccountNavigation.settings },
    { pathname: '/account/orders', current: en.AccountNavigation.orders },
    { pathname: '/account/orders/[id]', current: en.AccountNavigation.orders },
  ])('marks "$current" on $pathname', ({ pathname, current }) => {
    mockUsePathname.mockReturnValue(pathname);
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <AccountNavigation />
      </NextIntlClientProvider>,
    );

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/account',
      '/account/orders',
    ]);
    expect(
      links
        .filter((link) => link.getAttribute('aria-current') === 'page')
        .map(({ textContent }) => textContent),
    ).toEqual([current]);
  });
});
