import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import OrderDetailLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'OrderDetailLoading') =>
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

describe('OrderDetailLoading', () => {
  test('has the title of the page and lets the customer go back meanwhile', async () => {
    render(await OrderDetailLoading());

    expect(
      screen.getByRole('heading', { level: 1, name: en.OrderDetailPage.title }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: en.OrderDetailPage.backToOrders }),
    ).toHaveAttribute('href', '/account/orders');
    expect(
      screen.queryByText(en.OrderDetailPage.notFoundTitle),
    ).not.toBeInTheDocument();
  });
});
