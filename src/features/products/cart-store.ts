import { CART_STORAGE_KEY, CUSTOM_BLEND_PRICE_CENTS } from './constants';
import type { Product } from './schema';
import type { CartItem } from './types';
import { storedCartSchema, type StoredCart } from './validators';

const EMPTY_CART: StoredCart = { items: [], completedCheckoutId: null };

const listeners = new Set<() => void>();
let currentCart: StoredCart | null = null;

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
    getCart().items.map((item) => [item.id, item.imageBase64]),
  );
  const storedCart = readStoredCart();
  setCurrentCart({
    ...storedCart,
    items: storedCart.items.map((item) => ({
      ...item,
      imageBase64: item.imageBase64 ?? knownImages.get(item.id) ?? null,
    })),
  });
  void refreshCartProducts(
    storedCart.items.filter((item) => !knownImages.has(item.id)),
  );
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
    }
  };
}

export function updateCartItems(
  getNextItems: (items: CartItem[]) => CartItem[],
) {
  const cart = getCart();
  const nextCart = { ...cart, items: getNextItems(cart.items) };
  setCurrentCart(nextCart);
  writeStoredCart(nextCart);
}

export function completeCheckout(checkoutId: string) {
  if (getCart().completedCheckoutId === checkoutId) return;

  const nextCart = { items: [], completedCheckoutId: checkoutId };
  setCurrentCart(nextCart);
  writeStoredCart(nextCart);
}

const refreshCartProduct = async (productId: string) => {
  try {
    const response = await fetch(
      `/api/products/${encodeURIComponent(productId)}`,
    );
    if (response.status === 404) {
      updateCartItems((items) => items.filter((item) => item.id !== productId));
      return;
    }
    if (!response.ok) {
      console.error('Failed to refresh a cart product:', response.status);
      return;
    }

    const product: Product = await response.json();
    updateCartItems((items) =>
      items
        .map((item) =>
          item.id === productId
            ? {
                ...item,
                priceCents: product.priceCents,
                stock: product.stock,
                imageBase64: product.imageBase64,
                quantity: Math.min(item.quantity, product.stock),
              }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  } catch (error) {
    console.error('Failed to refresh a cart product:', error);
  }
};

export async function refreshCartProducts(items: CartItem[]) {
  await Promise.all(
    items
      .filter((item) => !item.customBlend)
      .map((item) => refreshCartProduct(item.id)),
  );
}
