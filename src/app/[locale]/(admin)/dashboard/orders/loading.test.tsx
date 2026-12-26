import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { OrderTable } from './components/order-table';
import OrdersLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'OrdersLoading') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const getColumns = () =>
  screen.getAllByRole('columnheader').map(({ textContent }) => textContent);

afterEach(() => {
  cleanup();
});

describe('OrdersLoading', () => {
  test('has the title of the page and the columns of the table that replaces it', async () => {
    render(await OrdersLoading());
    expect(screen.getByText(en.OrdersPage.title)).toBeVisible();
    const loadingColumns = getColumns();
    cleanup();

    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <OrderTable
          orders={[
            {
              id: 'order-1',
              totalCents: 2_119,
              status: 'PAID',
              paymentMethod: 'CARD',
              paidWithoutStockAt: null,
              createdAt: new Date('2026-12-01T15:00:00.000Z'),
              user: 'camila@example.com',
              itemCount: 1,
              returnedUnits: 0,
              exchangedUnits: 0,
              hasOpenReturnRequest: false,
            },
          ]}
        />
      </NextIntlClientProvider>,
    );

    expect(loadingColumns).toEqual(getColumns());
  });
});
