import { describe, expect, test } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';

import {
  arrangeProducts,
  isProductSort,
  type ProductSort,
} from './arrange-products';

const buildProduct = (
  name: string,
  priceCents: number,
  stock: number,
): LocalizedProduct => ({
  id: name,
  name,
  description: `${name} description`,
  priceCents,
  stock,
  minStock: 1,
  isActive: true,
  imageUrl: null,
  categoryId: 'category',
  category: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
});

const products = [
  buildProduct('Zinc', 2_000, 0),
  buildProduct('Árbol', 3_000, 4),
  buildProduct('Beech', 1_000, 2),
];

const getNames = (sort: ProductSort, search = '') =>
  arrangeProducts(products, { search, sort, locale: 'es' }).map(
    ({ name }) => name,
  );

describe('arrangeProducts', () => {
  test.each<{ sort: ProductSort; names: string[] }>([
    { sort: 'recommended', names: ['Árbol', 'Beech', 'Zinc'] },
    { sort: 'priceAscending', names: ['Beech', 'Zinc', 'Árbol'] },
    { sort: 'priceDescending', names: ['Árbol', 'Zinc', 'Beech'] },
    { sort: 'name', names: ['Árbol', 'Beech', 'Zinc'] },
  ])('sorts by $sort', ({ sort, names }) => {
    expect(getNames(sort)).toEqual(names);
  });

  test('keeps only the products that match the search', () => {
    expect(getNames('recommended', 'arbol')).toEqual(['Árbol']);
  });

  test('knows which sorts exist', () => {
    expect(isProductSort('name')).toBe(true);
    expect(isProductSort('newest')).toBe(false);
  });
});
