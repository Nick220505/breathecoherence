import { cleanup, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { Breadcrumbs } from './breadcrumbs';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, ...props }: React.ComponentProps<'a'>) => (
    <a {...props}>{children}</a>
  ),
}));

afterEach(cleanup);

test('Breadcrumbs links to the pages above and marks the current one', () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Breadcrumbs
        links={[{ name: 'Store', href: '/store' }]}
        current="Aspen"
      />
    </NextIntlClientProvider>,
  );

  const breadcrumbs = within(
    screen.getByRole('navigation', { name: 'Breadcrumb' }),
  );
  expect(breadcrumbs.getByRole('link', { name: 'Store' })).toHaveAttribute(
    'href',
    '/store',
  );
  expect(breadcrumbs.getByText('Aspen')).toHaveAttribute(
    'aria-current',
    'page',
  );
});
