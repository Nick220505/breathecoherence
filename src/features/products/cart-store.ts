import type { Locale } from 'next-intl';

import { getCartLineId, getProductUnits, reconcileCart } from './cart-lines';
import { CART_STORAGE_KEY, CUSTOM_BLEND_PRICE_CENTS } from './constants';
import type { CartItem, LocalizedProduct } from './types';
import { storedCartSchema, type StoredCart } from './validators';

const EMPTY_CART: StoredCart = {
  items: [],
  changes: [],
  completedCheckoutId: null,
};

const listeners = new Set<() => void>();
let currentCart: StoredCart | null = null;
let latestRefresh: { locale: Locale } | null = null;
let refreshInProgress: Promise<void> | null = null;

const readStoredCart = (): StoredCart => {
  try {
    const serializedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    if (serializedCart === null) return { ...EMPTY_CART };

    const storedCart = storedCartSchema.parse(JSON.parse(serializedCart));
    return {
      ...storedCart,
      items: storedCart.items.map((item) =>
        item.customBlend
          ? { ...item, priceCents: CUSTOM_BLEND_PRICE_CENTS }
          : item,
      ),
    };
  } catch (error) {
    console.error('Failed to load the stored cart:', error);
    return { ...EMPTY_CART };
  }
};

const writeStoredCart = (cart: StoredCart) => {
  try {
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        ...cart,
        items: cart.items.map((item) => ({
          ...item,
          imageBase64: item.imageBase64?.startsWith('data:')
            ? null
            : item.imageBase64,
        })),
      }),
    );
  } catch (error) {
    console.error('Failed to store the cart:', error);
  }
};

const setCurrentCart = (cart: StoredCart) => {
  currentCart = cart;
  listeners.forEach((listener) => listener());
};

const handleStorageChange = (event: StorageEvent) => {
  if (event.key !== null && event.key !== CART_STORAGE_KEY) return;

  const knownImages = new Map(
    getCart().items.map((item) => [getCartLineId(item), item.imageBase64]),
  );
  const storedCart = readStoredCart();
  setCurrentCart({
    ...storedCart,
    items: storedCart.items.map((item) => ({
      ...item,
      imageBase64:
        item.imageBase64 ?? knownImages.get(getCartLineId(item)) ?? null,
    })),
  });

  const hasNewItems = storedCart.items.some(
    (item) => !knownImages.has(getCartLineId(item)),
  );
  if (hasNewItems && latestRefresh) void refreshCart(latestRefresh.locale);
};

export function getCart(): StoredCart {
  currentCart ??= readStoredCart();
  return currentCart;
}

export function getServerCart(): StoredCart {
  return EMPTY_CART;
}

export function subscribeToCart(listener: () => void) {
  if (listeners.size === 0) {
    window.addEventListener('storage', handleStorageChange);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('storage', handleStorageChange);
      currentCart = null;
      latestRefresh = null;
      refreshInProgress = null;
    }
  };
}

const saveCart = (cart: StoredCart) => {
  setCurrentCart(cart);
  writeStoredCart(cart);
};

export function updateCartItems(
  getNextItems: (items: CartItem[]) => CartItem[],
) {
  const cart = getCart();
  saveCart({ ...cart, items: getNextItems(cart.items) });
}

export function dismissCartChanges() {
  saveCart({ ...getCart(), changes: [] });
}

export function completeCheckout(checkoutId: string) {
  if (getCart().completedCheckoutId === checkoutId) return;

  saveCart({ items: [], changes: [], completedCheckoutId: checkoutId });
}

const fetchProduct = async (
  productId: string,
  locale: Locale,
): Promise<LocalizedProduct | null | undefined> => {
  try {
    const response = await fetch(
      `/api/products/${encodeURIComponent(productId)}?locale=${locale}`,
    );
    if (response.status === 404) return null;
    if (!response.ok) {
      console.error('Failed to refresh a cart product:', response.status);
      return undefined;
    }

    const product: LocalizedProduct = await response.json();
    return product;
  } catch (error) {
    console.error('Failed to refresh a cart product:', error);
    return undefined;
  }
};

const refreshItems = async (refresh: NonNullable<typeof latestRefresh>) => {
  const products = new Map<string, LocalizedProduct | null>();
  await Promise.all(
    [...getProductUnits(getCart().items).keys()].map(async (productId) => {
      const product = await fetchProduct(productId, refresh.locale);
      if (product !== undefined) products.set(productId, product);
    }),
  );
  if (latestRefresh !== refresh) return;

  const cart = getCart();
  const { items, changes } = reconcileCart(cart.items, products);
  if (JSON.stringify(items) === JSON.stringify(cart.items)) return;

  const changedLineIds = new Set(changes.map((change) => change.lineId));
  saveCart({
    ...cart,
    items,
    changes: [
      ...cart.changes.filter((change) => !changedLineIds.has(change.lineId)),
      ...changes,
    ],
  });
};

export async function refreshCart(locale: Locale) {
  if (refreshInProgress && latestRefresh?.locale === locale)
    return refreshInProgress;

  const refresh = { locale };
  latestRefresh = refresh;
  const refreshPromise = refreshItems(refresh);
  refreshInProgress = refreshPromise;
  await refreshPromise;
  if (latestRefresh === refresh) refreshInProgress = null;
}
