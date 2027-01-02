import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import ProductNotFound from './not-found';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ProductNotFound') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('ProductNotFound', () => {
  test('explains that the product is gone and goes back to the store', async () => {
    render(await ProductNotFound());

    expect(
      screen.getByRole('heading', { level: 1, name: 'Product Not Found' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to Store' })).toHaveAttribute(
      'href',
      '/store',
    );
  });
});
