'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { type Locale, useLocale } from 'next-intl';

import {
  getCartLineId,
  getRemainingUnits,
} from '@/features/products/cart-lines';
import {
  completeCheckout,
  dismissCartChanges,
  getCart,
  getServerCart,
  refreshCart,
  subscribeToCart,
  updateCartItems,
} from '@/features/products/cart-store';
import type { CartItem, CartProduct } from '@/features/products/types';
import type { CartChange } from '@/features/products/validators';

interface CartContextType {
  cart: CartItem[];
  cartChanges: CartChange[];
  isCartReady: boolean;
  total: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: CartProduct) => boolean;
  removeFromCart: (lineId: string) => void;
  completeCheckout: (checkoutId: string) => void;
  dismissCartChanges: () => void;
  refreshCart: (locale: Locale) => Promise<void>;
  updateQuantity: (lineId: string, quantity: number) => boolean;
  getTotalPrice: () => number;
  getTotalItems: () => number;
  canAddToCart: (product: CartProduct, additionalQuantity?: number) => boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
  const locale = useLocale();
  const storedCart = useSyncExternalStore(
    subscribeToCart,
    getCart,
    getServerCart,
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const { items: cart, changes: cartChanges } = storedCart;
  const isCartReady = storedCart !== getServerCart();

  useEffect(() => {
    void refreshCart(locale);
  }, [locale]);

  const canAddToCart = useCallback(
    (product: CartProduct, additionalQuantity = 1) =>
      getRemainingUnits(product, cart) >= additionalQuantity,
    [cart],
  );

  const addToCart = useCallback(
    (product: CartProduct): boolean => {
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
    },
    [canAddToCart],
  );

  const removeFromCart = useCallback((lineId: string) => {
    updateCartItems((prevCart) =>
      prevCart.filter((item) => getCartLineId(item) !== lineId),
    );
  }, []);

  const updateQuantity = useCallback(
    (lineId: string, quantity: number): boolean => {
      const cartItem = cart.find((item) => getCartLineId(item) === lineId);
      if (!cartItem || quantity < 1) return false;
      if (!canAddToCart(cartItem, quantity - cartItem.quantity)) return false;

      updateCartItems((prevCart) =>
        prevCart.map((item) =>
          getCartLineId(item) === lineId ? { ...item, quantity } : item,
        ),
      );
      return true;
    },
    [cart, canAddToCart],
  );

  const getTotalPrice = useCallback(() => {
    return cart.reduce((total, item) => {
      const itemQuantity = item.quantity ?? 0;
      const itemPriceCents = item.priceCents ?? 0;
      return total + itemPriceCents * itemQuantity;
    }, 0);
  }, [cart]);

  const getTotalItems = useCallback(() => {
    return cart.reduce((total, item) => total + (item.quantity ?? 0), 0);
  }, [cart]);

  const total = getTotalPrice();

  const contextValue = useMemo(
    () => ({
      cart,
      cartChanges,
      isCartReady,
      total,
      isCartOpen,
      setIsCartOpen,
      addToCart,
      removeFromCart,
      completeCheckout,
      dismissCartChanges,
      refreshCart,
      updateQuantity,
      getTotalPrice,
      getTotalItems,
      canAddToCart,
    }),
    [
      cart,
      cartChanges,
      isCartReady,
      total,
      isCartOpen,
      setIsCartOpen,
      addToCart,
      removeFromCart,
      updateQuantity,
      getTotalPrice,
      getTotalItems,
      canAddToCart,
    ],
  );

  return <CartContext value={contextValue}>{children}</CartContext>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
