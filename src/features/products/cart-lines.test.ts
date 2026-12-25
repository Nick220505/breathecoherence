import { describe, expect, test } from 'vitest';

import { getCartLineId, getRemainingUnits, reconcileCart } from './cart-lines';
import type { CartItem, LocalizedProduct } from './types';

const buildProduct = (
  overrides: Partial<LocalizedProduct> = {},
): LocalizedProduct => ({
  id: 'olive',
  name: 'Olivo',
  description: 'Esencia de olivo',
  categoryId: 'category-1',
  priceCents: 1200,
  stock: 5,
  minStock: 0,
  isActive: true,
  imageUrl: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  category: {
    id: 'category-1',
    name: 'Esencia Floral',
    defaultName: 'Flower Essence',
    description: 'Esencias',
    slug: 'flower-essence',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
  ...overrides,
});

const olive = buildProduct();

const buildItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  ...olive,
  name: 'Olive',
  base: 'water',
  quantity: 1,
  ...overrides,
});

const buildBlend = (overrides: Partial<CartItem> = {}): CartItem => ({
  ...olive,
  id: 'custom-blend-1',
  name: 'Custom Blend (Olive, Aspen)',
  priceCents: 1999,
  quantity: 1,
  customBlend: {
    base: 'brandy',
    essenceIds: ['olive', 'aspen'],
    essences: [
      { id: 'olive', name: 'Olive', stock: 5 },
      { id: 'aspen', name: 'Aspen', stock: 5 },
    ],
  },
  ...overrides,
});

const refreshed = (...products: LocalizedProduct[]) =>
  new Map<string, LocalizedProduct | null>(
    products.map((product) => [product.id, product]),
  );

describe('getCartLineId', () => {
  test('separates the bases of one essence', () => {
    expect(getCartLineId({ id: 'olive', base: 'water' })).not.toBe(
      getCartLineId({ id: 'olive', base: 'brandy' }),
    );
    expect(getCartLineId({ id: 'cube' })).toBe('cube');
  });
});

describe('getRemainingUnits', () => {
  test('counts the units of both bases and of the blends', () => {
    const essence = buildItem({ quantity: 1 });
    const blend = buildBlend({ quantity: 2 });
    const items = [essence, buildItem({ base: 'brandy', quantity: 1 }), blend];

    expect(getRemainingUnits(essence, items)).toBe(1);
    expect(getRemainingUnits(blend, items)).toBe(1);
  });
});

describe('reconcileCart', () => {
  test('uses the language and the data of the refreshed products', () => {
    const { items, changes } = reconcileCart(
      [buildItem(), buildBlend()],
      refreshed(buildProduct(), buildProduct({ id: 'aspen', name: 'Álamo' })),
    );

    expect(items[0]?.name).toBe('Olivo');
    expect(items[1]?.customBlend?.essences.map(({ name }) => name)).toEqual([
      'Olivo',
      'Álamo',
    ]);
    expect(changes).toEqual([]);
  });

  test('reduces the lines to the stock they share', () => {
    const { items, changes } = reconcileCart(
      [
        buildItem({ quantity: 2 }),
        buildItem({ base: 'brandy', quantity: 3 }),
        buildBlend(),
      ],
      refreshed(buildProduct({ stock: 3 }), buildProduct({ id: 'aspen' })),
    );

    expect(items.map(({ quantity }) => quantity)).toEqual([2, 1]);
    expect(changes).toMatchObject([
      { kind: 'REDUCED', name: 'Olivo', base: 'brandy', quantity: 1 },
      { kind: 'REMOVED', essenceNames: ['Olivo', 'Olivo'], base: 'brandy' },
    ]);
  });

  test('reports a new price', () => {
    const { items, changes } = reconcileCart(
      [buildItem()],
      refreshed(buildProduct({ priceCents: 1500 })),
    );

    expect(items[0]?.priceCents).toBe(1500);
    expect(changes).toMatchObject([
      { kind: 'PRICE_CHANGED', priceCents: 1500 },
    ]);
  });

  test('removes a deleted product and a blend with a deleted essence', () => {
    const products = refreshed(buildProduct({ id: 'aspen' }));
    products.set('olive', null);

    const { items, changes } = reconcileCart(
      [buildItem(), buildBlend()],
      products,
    );

    expect(items).toEqual([]);
    expect(changes.map(({ kind }) => kind)).toEqual(['REMOVED', 'REMOVED']);
  });

  test('asks for the base of an essence that was stored without it', () => {
    const { items, changes } = reconcileCart(
      [buildItem({ base: undefined })],
      refreshed(buildProduct()),
    );

    expect(items).toEqual([]);
    expect(changes).toMatchObject([{ kind: 'BASE_REQUIRED' }]);
  });

  test('keeps a line when its product could not be refreshed', () => {
    const items = [buildItem(), buildBlend()];

    expect(reconcileCart(items, new Map())).toEqual({ items, changes: [] });
  });
});
