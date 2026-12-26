import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  completeCheckout,
  dismissCartChanges,
  getCart,
  getServerCart,
  refreshCart,
  subscribeToCart,
  updateCartItems,
} from './cart-store';
import {
  CART_STORAGE_KEY,
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
} from './constants';
import type { CartItem } from './types';

const EMPTY_CART = { items: [], changes: [], completedCheckoutId: null };

const mockFetch = vi.fn<typeof fetch>();
const onChange = vi.fn();
let unsubscribe: () => void;

const cube: CartItem = {
  id: 'cube',
  name: 'Cube',
  description: 'Earth element',
  priceCents: 1_999,
  stock: 5,
  imageUrl: null,
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  quantity: 1,
};
const sphere: CartItem = { ...cube, id: 'sphere', name: 'Sphere' };
const blend: CartItem = {
  ...cube,
  id: 'custom-blend-1',
  name: 'Custom Blend',
  priceCents: 1,
  imageUrl: '/images/old-photo.jpg',
  customBlend: {
    base: 'water',
    essenceIds: ['olive', 'aspen'],
    essences: [
      { id: 'olive', name: 'Olive', stock: 2 },
      { id: 'aspen', name: 'Aspen', stock: 5 },
    ],
  },
};

const storeCart = (items: CartItem[]) =>
  window.localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({ ...EMPTY_CART, items }),
  );

const readStorage = (): unknown =>
  JSON.parse(window.localStorage.getItem(CART_STORAGE_KEY) ?? 'null');

const changeInAnotherTab = (key: string | null = CART_STORAGE_KEY) =>
  window.dispatchEvent(new StorageEvent('storage', { key }));

const answerWithProducts = (products: Record<string, Partial<CartItem>>) =>
  mockFetch.mockImplementation(async (url) => {
    const [, id] = /products\/([^?]+)/.exec(String(url)) ?? [];
    return id in products
      ? Response.json({ ...cube, id, category: null, ...products[id] })
      : new Response(null, { status: 404 });
  });

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  unsubscribe = subscribeToCart(onChange);
});

afterEach(() => {
  unsubscribe();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('reading the cart', () => {
  test('is empty on the server and on a first visit', () => {
    expect(getServerCart()).toEqual(EMPTY_CART);
    expect(getCart()).toEqual(EMPTY_CART);
  });

  test('gives the same object until something changes', () => {
    storeCart([cube]);

    expect(getCart().items).toEqual([cube]);
    expect(getCart()).toBe(getCart());
  });

  test('uses the current price and photo for a stored custom blend', () => {
    storeCart([blend]);

    expect(getCart().items).toEqual([
      {
        ...blend,
        priceCents: CUSTOM_BLEND_PRICE_CENTS,
        imageUrl: CUSTOM_BLEND_IMAGE_PATH,
      },
    ]);
  });

  test.each(['not json', '{"items":[{"id":"cube"}]}'])(
    'is empty when the browser holds %s',
    (storedCart) => {
      window.localStorage.setItem(CART_STORAGE_KEY, storedCart);

      expect(getCart()).toEqual(EMPTY_CART);
      expect(console.error).toHaveBeenCalledOnce();
    },
  );
});

describe('changing the cart', () => {
  test('stores the new products and tells every listener', () => {
    const onChangeElsewhere = vi.fn();
    const unsubscribeElsewhere = subscribeToCart(onChangeElsewhere);

    updateCartItems((items) => [...items, cube]);

    expect(getCart().items).toEqual([cube]);
    expect(readStorage()).toMatchObject({ items: [{ id: 'cube' }] });
    expect(onChange).toHaveBeenCalledOnce();
    expect(onChangeElsewhere).toHaveBeenCalledOnce();

    unsubscribeElsewhere();
    updateCartItems(() => []);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChangeElsewhere).toHaveBeenCalledOnce();
  });

  test('works in memory when the browser cannot store it', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage is full');
    });

    updateCartItems(() => [cube]);

    expect(getCart().items).toEqual([cube]);
    expect(console.error).toHaveBeenCalledOnce();
  });

  test('empties the cart once for each paid order', () => {
    updateCartItems(() => [cube]);
    completeCheckout('order-1');
    expect(getCart()).toEqual({
      ...EMPTY_CART,
      completedCheckoutId: 'order-1',
    });

    updateCartItems(() => [sphere]);
    completeCheckout('order-1');
    expect(getCart().items).toEqual([sphere]);
  });
});

describe('another tab', () => {
  test.each([CART_STORAGE_KEY, null])(
    'updates the cart when the changed key is %s',
    (key) => {
      expect(getCart().items).toEqual([]);
      storeCart([cube]);

      changeInAnotherTab(key);

      expect(getCart().items).toEqual([cube]);
      expect(onChange).toHaveBeenCalledOnce();
    },
  );

  test('changes nothing when it stores something else', () => {
    getCart();
    storeCart([cube]);

    changeInAnotherTab('another-key');

    expect(getCart().items).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('checks the price of a product that it adds, not of a removal', async () => {
    answerWithProducts({ cube: {}, sphere: { name: 'Sphere' } });
    updateCartItems(() => [cube]);
    await refreshCart('es');
    mockFetch.mockClear();

    storeCart([]);
    changeInAnotherTab();
    expect(mockFetch).not.toHaveBeenCalled();

    storeCart([sphere]);
    changeInAnotherTab();
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/products/sphere?locale=es',
    );
  });

  test('is not followed after the last listener leaves', () => {
    updateCartItems(() => [cube]);
    unsubscribe();
    storeCart([sphere]);

    changeInAnotherTab();

    expect(onChange).toHaveBeenCalledOnce();
    expect(getCart().items).toEqual([sphere]);
  });
});

describe('refreshing the cart', () => {
  test('explains the changes until they are dismissed', async () => {
    answerWithProducts({ cube: { priceCents: 2_500 } });
    updateCartItems(() => [cube, sphere]);

    await refreshCart('en');

    expect(getCart().items).toEqual([{ ...cube, priceCents: 2_500 }]);
    expect(getCart().changes).toMatchObject([
      { lineId: 'cube', kind: 'PRICE_CHANGED', priceCents: 2_500 },
      { lineId: 'sphere', kind: 'REMOVED' },
    ]);

    dismissCartChanges();
    expect(getCart().changes).toEqual([]);
    expect(getCart().items).toHaveLength(1);
  });

  test('keeps only the latest change of each product', async () => {
    updateCartItems(() => [cube, sphere]);
    answerWithProducts({ cube: { priceCents: 2_500 } });
    await refreshCart('en');
    answerWithProducts({ cube: { priceCents: 3_000 } });

    await refreshCart('en');

    expect(getCart().changes).toMatchObject([
      { lineId: 'sphere', kind: 'REMOVED' },
      { lineId: 'cube', kind: 'PRICE_CHANGED', priceCents: 3_000 },
    ]);
  });

  test('tells nobody when nothing changed', async () => {
    answerWithProducts({ cube: {} });
    updateCartItems(() => [cube]);
    onChange.mockClear();

    await refreshCart('en');

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  test.each([
    {
      reason: 'the server fails',
      respond: async () => new Response(null, { status: 500 }),
    },
    {
      reason: 'there is no connection',
      respond: () => Promise.reject(new Error('Offline')),
    },
  ])('keeps the products when $reason', async ({ respond }) => {
    mockFetch.mockImplementation(respond);
    updateCartItems(() => [cube]);

    await refreshCart('en');

    expect(getCart()).toEqual({ ...EMPTY_CART, items: [cube] });
    expect(console.error).toHaveBeenCalledOnce();
  });

  test('asks once when two parts of the page refresh at the same time', async () => {
    answerWithProducts({ cube: {} });
    updateCartItems(() => [cube]);

    await Promise.all([refreshCart('en'), refreshCart('en')]);
    expect(mockFetch).toHaveBeenCalledOnce();

    await refreshCart('en');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  test('keeps the newest language when the older answer arrives last', async () => {
    const lateRequest = Promise.withResolvers<Response>();
    updateCartItems(() => [cube]);
    mockFetch.mockReturnValueOnce(lateRequest.promise);
    const olderRefresh = refreshCart('en');
    answerWithProducts({ cube: { name: 'Cubo' } });

    await refreshCart('es');
    lateRequest.resolve(Response.json({ ...cube, category: null }));
    await olderRefresh;

    expect(getCart().items).toMatchObject([{ name: 'Cubo' }]);
  });

  test('keeps a product that was added while it was asking', async () => {
    const lateRequest = Promise.withResolvers<Response>();
    updateCartItems(() => [cube]);
    mockFetch.mockReturnValueOnce(lateRequest.promise);
    const refresh = refreshCart('en');

    updateCartItems((items) => [...items, sphere]);
    lateRequest.resolve(Response.json({ ...cube, stock: 9, category: null }));
    await refresh;

    expect(getCart().items).toEqual([{ ...cube, stock: 9 }, sphere]);
  });
});
