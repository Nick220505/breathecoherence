import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ProductError from './error';

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const renderError = (error: Error & { digest?: string }) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ProductError error={error} retry={vi.fn()} />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ProductError', () => {
  test('offers another try and a way back to the store', () => {
    renderError(new Error('connection refused'));

    expect(
      screen.getByRole('heading', { level: 1, name: 'Something Went Wrong' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Back to Store' })).toHaveAttribute(
      'href',
      '/store',
    );
  });

  test('shows the code that support needs, never the technical message', () => {
    renderError(
      Object.assign(new Error('connection refused'), { digest: '3141592' }),
    );

    expect(screen.getByText('Error code: 3141592')).toBeVisible();
    expect(screen.queryByText(/connection refused/)).not.toBeInTheDocument();
  });

  test('leaves the code out when there is none', () => {
    const error = new Error('connection refused');
    renderError(error);

    expect(screen.queryByText(/Error code/)).not.toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('Product page error:', error);
  });
});
