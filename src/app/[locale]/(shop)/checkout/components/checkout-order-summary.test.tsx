import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import messages from '@/messages/en.json';

import { CheckoutOrderSummary } from './checkout-order-summary';

vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({ cart: [] }),
}));

const renderSummary = (taxCents: number | null, isCalculatingTax = false) =>
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <CheckoutOrderSummary
        isCalculatingTax={isCalculatingTax}
        totals={{
          subtotalCents: 2200,
          taxCents,
          totalCents: 2200 + (taxCents ?? 0),
        }}
      />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe('CheckoutOrderSummary', () => {
  test('says that the tax depends on the address', () => {
    renderSummary(null);

    expect(screen.getByText('Calculated with your address')).toBeVisible();
    expect(screen.getByText('Total before tax')).toBeVisible();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
  });

  test('says that the tax is being calculated', () => {
    renderSummary(null, true);

    expect(screen.getByText('Calculating')).toBeVisible();
    expect(screen.getByText('Total before tax')).toBeVisible();
  });

  test('shows the tax and the total', () => {
    renderSummary(165);

    expect(screen.getByText('$1.65')).toBeVisible();
    expect(screen.getByText('$23.65')).toBeVisible();
    expect(screen.getByText('Total')).toBeVisible();
  });

  test('shows an order without tax', () => {
    renderSummary(0);

    expect(screen.getByText('$0.00')).toBeVisible();
    expect(screen.getByText('Total')).toBeVisible();
  });
});
