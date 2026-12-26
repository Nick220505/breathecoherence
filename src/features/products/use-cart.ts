import { useSyncExternalStore } from 'react';

import { getCartLineId, getRemainingUnits } from './cart-lines';
import {
  completeCheckout,
  dismissCartChanges,
  getCart,
  getServerCart,
  refreshCart,
  subscribeToCart,
  updateCartItems,
} from './cart-store';
import type { CartProduct } from './types';

export function useCart() {
  const storedCart = useSyncExternalStore(
    subscribeToCart,
    getCart,
    getServerCart,
  );
  const { items: cart, changes: cartChanges } = storedCart;
  const isCartReady = storedCart !== getServerCart();

  const canAddToCart = (product: CartProduct, additionalQuantity = 1) =>
    getRemainingUnits(product, cart) >= additionalQuantity;

  const addToCart = (product: CartProduct): boolean => {
    if (!canAddToCart(product)) return false;

    const lineId = getCartLineId(product);
    updateCartItems((prevCart) =>
      prevCart.some((item) => getCartLineId(item) === lineId)
        ? prevCart.map((item) =>
            getCartLineId(item) === lineId
              ? { ...item, quantity: item.quantity + 1 }
              : item,
          )
        : [...prevCart, { ...product, quantity: 1 }],
    );
    return true;
  };

  const removeFromCart = (lineId: string) => {
    updateCartItems((prevCart) =>
      prevCart.filter((item) => getCartLineId(item) !== lineId),
    );
  };

  const updateQuantity = (lineId: string, quantity: number): boolean => {
    const cartItem = cart.find((item) => getCartLineId(item) === lineId);
    if (!cartItem || quantity < 1) return false;
    if (!canAddToCart(cartItem, quantity - cartItem.quantity)) return false;

    updateCartItems((prevCart) =>
      prevCart.map((item) =>
        getCartLineId(item) === lineId ? { ...item, quantity } : item,
      ),
    );
    return true;
  };

  const total = cart.reduce(
    (sum, item) => sum + (item.priceCents ?? 0) * (item.quantity ?? 0),
    0,
  );
  const totalItems = cart.reduce((sum, item) => sum + (item.quantity ?? 0), 0);

  return {
    cart,
    cartChanges,
    isCartReady,
    total,
    totalItems,
    addToCart,
    removeFromCart,
    completeCheckout,
    dismissCartChanges,
    refreshCart,
    updateQuantity,
    canAddToCart,
  };
}
