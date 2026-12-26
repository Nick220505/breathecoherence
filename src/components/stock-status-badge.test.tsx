import { cleanup, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import en from '@/messages/en.json';

import { StockStatusBadge } from './stock-status-badge';

afterEach(cleanup);

describe('StockStatusBadge', () => {
  test.each([
    { stock: 0, minStock: 5, text: 'Out of stock' },
    { stock: 5, minStock: 5, text: 'Low stock (5)' },
    { stock: 6, minStock: 5, text: 'In stock (6)' },
    { stock: 0, minStock: 0, text: 'Out of stock' },
  ])(
    'says "$text" with $stock units and a minimum of $minStock',
    ({ stock, minStock, text }) => {
      const { container } = render(
        <NextIntlClientProvider locale="en" messages={en}>
          <StockStatusBadge stock={stock} minStock={minStock} />
        </NextIntlClientProvider>,
      );

      expect(container.textContent).toBe(text);
    },
  );
});
