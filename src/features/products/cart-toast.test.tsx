import { afterEach, expect, test, vi } from 'vitest';

import { subscribeToCartPanel } from './cart-panel';
import { showCartToast } from './cart-toast';

const { mockSuccess } = vi.hoisted(() => ({ mockSuccess: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: mockSuccess } }));

afterEach(() => {
  vi.clearAllMocks();
});

test('the notice of a new product opens the cart until nobody listens', () => {
  const onOpen = vi.fn();
  const unsubscribe = subscribeToCartPanel(onOpen);
  showCartToast({ message: 'Aspen is in your cart', viewCartLabel: 'View' });

  expect(mockSuccess).toHaveBeenCalledExactlyOnceWith('Aspen is in your cart', {
    action: { label: 'View', onClick: expect.any(Function) },
  });
  const { onClick } = mockSuccess.mock.lastCall?.[1].action;
  onClick();
  expect(onOpen).toHaveBeenCalledOnce();

  unsubscribe();
  onClick();
  expect(onOpen).toHaveBeenCalledOnce();
});
