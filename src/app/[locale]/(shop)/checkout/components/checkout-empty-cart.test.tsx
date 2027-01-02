import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { CartChange } from '@/features/products/validators';
import en from '@/messages/en.json';

import { CheckoutEmptyCart } from './checkout-empty-cart';

const { cartChanges } = vi.hoisted(() => {
  const cartChanges: CartChange[] = [];
  return { cartChanges };
});

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({ cartChanges, dismissCartChanges: vi.fn() }),
}));

const renderEmptyCart = () =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CheckoutEmptyCart />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  cartChanges.length = 0;
});

describe('CheckoutEmptyCart', () => {
  test('says that there is nothing to pay and offers the store', () => {
    renderEmptyCart();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Your Cart is Empty' }),
    ).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Continue Shopping' }),
    ).toHaveAttribute('href', '/store');
  });

  test('explains why the last product left the cart', () => {
    cartChanges.push({
      lineId: 'product-1',
      kind: 'REMOVED',
      name: 'Lavender candle',
      essenceNames: null,
      base: null,
      quantity: 0,
      priceCents: 1_250,
    });

    renderEmptyCart();

    expect(screen.getByText(/Lavender candle/)).toBeVisible();
  });
});
