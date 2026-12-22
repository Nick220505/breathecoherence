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

import {
  completeCheckout,
  getCart,
  getServerCart,
  refreshCartProducts,
  subscribeToCart,
  updateCartItems,
} from '@/features/products/cart-store';
import type { Product } from '@/features/products/schema';
import type { CartItem, CartProduct } from '@/features/products/types';

interface CartContextType {
  cart: CartItem[];
  isCartReady: boolean;
  total: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: CartProduct) => boolean;
  removeFromCart: (itemId: string) => void;
  completeCheckout: (checkoutId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => boolean;
  getTotalPrice: () => number;
  getTotalItems: () => number;
  canAddToCart: (product: Product, additionalQuantity?: number) => boolean;
  getAvailableStock: (productId: string, productStock: number) => number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

interface CartProviderProps {
  children: React.ReactNode;
}

export function CartProvider({ children }: CartProviderProps) {
  const storedCart = useSyncExternalStore(
    subscribeToCart,
    getCart,
    getServerCart,
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const cart = storedCart.items;
  const isCartReady = storedCart !== getServerCart();

  useEffect(() => {
    void refreshCartProducts(getCart().items);
  }, []);

  const getAvailableStock = useCallback(
    (productId: string, productStock: number) => {
      const cartItem = cart.find((item) => item.id === productId);
      const cartQuantity = cartItem?.quantity ?? 0;
      return Math.max(0, productStock - cartQuantity);
    },
    [cart],
  );

  const canAddToCart = useCallback(
    (product: Product, additionalQuantity = 1) => {
      const availableStock = getAvailableStock(product.id, product.stock);
      return availableStock >= additionalQuantity;
    },
    [getAvailableStock],
  );

  const addToCart = useCallback(
    (product: CartProduct): boolean => {
      if (!canAddToCart(product)) {
        return false;
      }

      updateCartItems((prevCart) => {
        if (product.customBlend) {
          return [...prevCart, { ...product, quantity: 1 }];
        }

        const existingItem = prevCart.find((item) => item.id === product.id);
        if (existingItem) {
          const newQuantity = (existingItem.quantity ?? 0) + 1;
          if (newQuantity > product.stock) {
            return prevCart;
          }
          return prevCart.map((item) =>
            item.id === product.id ? { ...item, quantity: newQuantity } : item,
          );
        }
        return [...prevCart, { ...product, quantity: 1 }];
      });
      return true;
    },
    [canAddToCart],
  );

  const removeFromCart = useCallback((itemId: string) => {
    updateCartItems((prevCart) =>
      prevCart.filter((item) => item.id !== itemId),
    );
  }, []);

  const updateQuantity = useCallback(
    (itemId: string, quantity: number): boolean => {
      if (quantity < 1) return false;

      const cartItem = cart.find((item) => item.id === itemId);
      if (!cartItem) return false;

      if (quantity > cartItem.stock) {
        return false;
      }

      updateCartItems((prevCart) =>
        prevCart.map((item) =>
          item.id === itemId ? { ...item, quantity } : item,
        ),
      );
      return true;
    },
    [cart],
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
      isCartReady,
      total,
      isCartOpen,
      setIsCartOpen,
      addToCart,
      removeFromCart,
      completeCheckout,
      updateQuantity,
      getTotalPrice,
      getTotalItems,
      canAddToCart,
      getAvailableStock,
    }),
    [
      cart,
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
      getAvailableStock,
    ],
  );

  return <CartContext value={contextValue}>{children}</CartContext>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within a CartProvider');
  return context;
}
