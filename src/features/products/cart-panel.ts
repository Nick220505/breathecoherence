const OPEN_CART_EVENT = 'cart:open';

export function openCartPanel() {
  window.dispatchEvent(new Event(OPEN_CART_EVENT));
}

export function subscribeToCartPanel(onOpen: () => void) {
  window.addEventListener(OPEN_CART_EVENT, onOpen);
  return () => window.removeEventListener(OPEN_CART_EVENT, onOpen);
}
