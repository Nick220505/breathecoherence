'use client';

import {
  createContext,
  use,
  useEffect,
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
  totalItems: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: CartProduct) => boolean;
  removeFromCart: (lineId: string) => void;
  completeCheckout: (checkoutId: string) => void;
  dismissCartChanges: () => void;
  refreshCart: (locale: Locale) => Promise<void>;
  updateQuantity: (lineId: string, quantity: number) => boolean;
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

  const contextValue: CartContextType = {
    cart,
    cartChanges,
    isCartReady,
    total,
    totalItems,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    removeFromCart,
    completeCheckout,
    dismissCartChanges,
    refreshCart,
    updateQuantity,
    canAddToCart,
  };

  return <CartContext value={contextValue}>{children}</CartContext>;
}

export function useCart() {
  const context = use(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
