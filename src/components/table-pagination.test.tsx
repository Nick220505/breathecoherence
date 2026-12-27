import type { ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { TablePagination } from './table-pagination';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
  }: {
    href: { pathname: string; query: { page: number } };
    children: ReactNode;
  }) => <a href={`${href.pathname}?page=${href.query.page}`}>{children}</a>,
}));

const renderPagination = (page: number, pageCount: number) =>
  render(
    <TablePagination
      pathname="/dashboard/orders"
      page={page}
      pageCount={pageCount}
    />,
  );

afterEach(cleanup);

describe('TablePagination', () => {
  test('links to the pages around the current one', () => {
    renderPagination(2, 3);

    expect(screen.getByRole('link', { name: 'previous' })).toHaveAttribute(
      'href',
      '/dashboard/orders?page=1',
    );
    expect(screen.getByRole('link', { name: 'next' })).toHaveAttribute(
      'href',
      '/dashboard/orders?page=3',
    );
  });

  test.each([
    { page: 1, disabled: 'previous', enabled: 'next' },
    { page: 3, disabled: 'next', enabled: 'previous' },
  ])('stops at page $page of 3', ({ page, disabled, enabled }) => {
    renderPagination(page, 3);

    expect(screen.getByRole('button', { name: disabled })).toBeDisabled();
    expect(screen.getByRole('link', { name: enabled })).toBeInTheDocument();
  });

  test('shows nothing when everything fits on one page', () => {
    const { container } = renderPagination(1, 1);

    expect(container).toBeEmptyDOMElement();
  });
});
