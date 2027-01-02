import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';

import DashboardError from './(admin)/dashboard/error';
import ProductError from './(shop)/store/product/[id]/error';
import LocaleError from './error';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(cleanup);

test.each([
  ['the site', LocaleError],
  ['the dashboard', DashboardError],
  ['a product', ProductError],
])('asks the server again from the error page of %s', async (_, ErrorPage) => {
  const user = userEvent.setup();
  const retry = vi.fn();
  render(<ErrorPage error={new Error('No connection')} retry={retry} />);

  await user.click(screen.getByRole('button', { name: 'tryAgain' }));

  expect(retry).toHaveBeenCalledOnce();
});

test('offers a way back to the home page', () => {
  render(<LocaleError error={new Error('No connection')} retry={vi.fn()} />);

  expect(screen.getByRole('link', { name: 'backToHome' })).toHaveAttribute(
    'href',
    '/',
  );
});
