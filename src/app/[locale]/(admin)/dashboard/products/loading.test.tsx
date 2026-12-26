import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator, NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { ProductTable } from './components/product-table';
import ProductsLoading from './loading';

vi.mock('next-intl/server', () => ({
  getTranslations: (namespace: 'ProductsLoading') =>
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

describe('ProductsLoading', () => {
  test('does not let anyone add a product before the page is ready', async () => {
    render(await ProductsLoading());

    expect(screen.getByText(en.ProductsPage.title)).toBeVisible();
    expect(
      screen.getByRole('button', { name: en.CreateProductButton.addProduct }),
    ).toBeDisabled();
  });

  test('has the columns of the table that replaces it', async () => {
    render(await ProductsLoading());
    const loadingColumns = getColumns();
    cleanup();

    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ProductTable
          products={[
            {
              id: 'product-1',
              name: 'Lavender candle',
              description: 'A candle that smells of lavender.',
              priceCents: 1_250,
              stock: 5,
              minStock: 2,
              isActive: true,
              imageUrl: null,
              categoryId: 'category-1',
              category: null,
              createdAt: new Date('2026-12-01T15:00:00.000Z'),
              updatedAt: new Date('2026-12-01T15:00:00.000Z'),
            },
          ]}
          categories={[]}
          canChangeStatus
          canDelete
        />
      </NextIntlClientProvider>,
    );

    expect(loadingColumns).toEqual(getColumns());
  });
});
