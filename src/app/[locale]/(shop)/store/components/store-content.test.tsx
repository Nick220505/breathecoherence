import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';
import en from '@/messages/en.json';

import { StoreContent } from './store-content';

vi.mock('./product/custom-blend-card', () => ({
  CustomBlendCard: () => <p>custom blend</p>,
}));
vi.mock('@/components/product-card', () => ({
  ProductCard: ({ product }: { product: LocalizedProduct }) => (
    <h3>{product.name}</h3>
  ),
}));

const buildProduct = (
  id: string,
  name: string,
  priceCents: number,
): LocalizedProduct => ({
  id,
  name,
  description: `Text of ${name}`,
  priceCents,
  stock: 10,
  minStock: 5,
  isActive: true,
  categoryId: 'category-1',
  category: null,
  imageUrl: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
});

const products = [
  buildProduct('1', 'Olive', 1_500),
  buildProduct('2', 'Aspen', 900),
];

const buildCategory = (slug: string | null) => ({
  id: 'category-1',
  name: 'Any name',
  description: 'Any description',
  slug,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
});

const renderStore = (props: React.ComponentProps<typeof StoreContent>) => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <StoreContent {...props} />
    </NextIntlClientProvider>,
  );
  return userEvent.setup();
};

const getNames = () =>
  screen.getAllByRole('heading', { level: 3 }).map((name) => name.textContent);

afterEach(cleanup);

describe('StoreContent', () => {
  test.each([
    { title: 'every product', category: undefined, isShown: true },
    { title: 'the essences', category: 'flower-essence', isShown: true },
    { title: 'another category', category: null, isShown: false },
  ])('offers a blend next to $title: $isShown', ({ category, isShown }) => {
    renderStore({
      products,
      category: category === undefined ? undefined : buildCategory(category),
    });

    expect(screen.queryAllByText('custom blend')).toHaveLength(isShown ? 1 : 0);
  });

  test('orders the products by price', async () => {
    const user = renderStore({ products });
    expect(getNames()).toEqual(['Olive', 'Aspen']);

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Sort by' }),
      'Price: low to high',
    );

    expect(getNames()).toEqual(['Aspen', 'Olive']);
  });

  test('finds a product and counts what is left', async () => {
    const user = renderStore({ products });

    await user.type(screen.getByRole('searchbox'), 'aspen');

    expect(getNames()).toEqual(['Aspen']);
    expect(screen.getByText('1 product')).toBeVisible();
    expect(screen.queryByText('custom blend')).not.toBeInTheDocument();
  });

  test('gives a way back from a search without results', async () => {
    const user = renderStore({ products });

    await user.type(screen.getByRole('searchbox'), 'zzz');
    expect(
      screen.getByRole('heading', { name: 'No products found' }),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(getNames()).toEqual(['Olive', 'Aspen']);
  });

  test('says that an empty category has nothing yet', () => {
    renderStore({ products: [], category: buildCategory(null) });

    expect(screen.getByText(en.StoreContent.checkLater)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Clear search' }),
    ).not.toBeInTheDocument();
  });
});
