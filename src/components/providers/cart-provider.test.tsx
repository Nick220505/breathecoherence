import { renderToString } from 'react-dom/server';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CART_STORAGE_KEY } from '@/features/products/constants';
import type { CartProduct } from '@/features/products/types';

import { CartProvider, useCart } from './cart-provider';

const mockFetch = vi.fn();

const cube: CartProduct = {
  id: 'cube',
  name: 'Cube',
  description: 'Earth element',
  priceCents: 1_999,
  stock: 5,
  imageBase64: 'data:image/png;base64,AAAA',
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const blend: CartProduct = {
  ...cube,
  id: 'custom-blend-1',
  name: 'Custom Blend',
  stock: 999,
  imageBase64: '/images/custom-blend.jpg',
  customBlend: { base: 'water', essenceIds: ['essence-1', 'essence-2'] },
};

const CartProbe = () => {
  const {
    cart,
    isCartReady,
    total,
    addToCart,
    removeFromCart,
    completeCheckout,
  } = useCart();

  return (
    <>
      <output data-testid="ready">{String(isCartReady)}</output>
      <output data-testid="total">{total}</output>
      <output data-testid="items">
        {cart.map((item) => `${item.id}x${item.quantity}`).join(',')}
      </output>
      <output data-testid="images">
        {cart.map((item) => item.imageBase64 ?? 'none').join(',')}
      </output>
      <button onClick={() => addToCart(cube)}>add cube</button>
      <button onClick={() => addToCart(blend)}>add blend</button>
      <button onClick={() => removeFromCart('cube')}>remove cube</button>
      <button onClick={() => completeCheckout('order-1')}>complete</button>
    </>
  );
};

const renderCart = () =>
  render(
    <CartProvider>
      <CartProbe />
    </CartProvider>,
  );

const announceStorageChange = () =>
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: CART_STORAGE_KEY }),
    );
  });

const reloadPage = () => {
  cleanup();
  renderCart();
};

describe('CartProvider', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockImplementation(async () => Response.json(cube));
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    mockFetch.mockReset();
  });

  test('is not ready while the page is rendered on the server', () => {
    const html = renderToString(
      <CartProvider>
        <CartProbe />
      </CartProvider>,
    );

    expect(html).toContain('<output data-testid="ready">false</output>');
  });

  test('is ready and empty on a first visit', () => {
    renderCart();

    expect(screen.getByTestId('ready')).toHaveTextContent('true');
    expect(screen.getByTestId('items')).toBeEmptyDOMElement();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('keeps the products, quantities and custom blends after a reload', async () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('add blend'));

    reloadPage();

    expect(screen.getByTestId('items')).toHaveTextContent(
      'cubex2,custom-blend-1x1',
    );
    await waitFor(() =>
      expect(screen.getByTestId('images')).toHaveTextContent(
        'data:image/png;base64,AAAA,/images/custom-blend.jpg',
      ),
    );
    expect(mockFetch.mock.calls).toEqual([['/api/products/cube']]);
  });

  test('does not store the image of a product', () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));

    const serializedCart = window.localStorage.getItem(CART_STORAGE_KEY);
    expect(serializedCart).toContain('"id":"cube"');
    expect(serializedCart).not.toContain('data:image');
    expect(screen.getByTestId('images')).toHaveTextContent('data:image');
  });

  test('uses the current price and stock after a reload', async () => {
    renderCart();
    for (let quantity = 0; quantity < 4; quantity++) {
      fireEvent.click(screen.getByText('add cube'));
    }
    mockFetch.mockImplementation(async () =>
      Response.json({ ...cube, priceCents: 2_500, stock: 3 }),
    );

    reloadPage();

    await waitFor(() =>
      expect(screen.getByTestId('total')).toHaveTextContent('7500'),
    );
    expect(screen.getByTestId('items')).toHaveTextContent('cubex3');
  });

  test.each([
    { reason: 'deleted', status: 404, body: { error: 'x' } },
    { reason: 'sold out', status: 200, body: { ...cube, stock: 0 } },
  ])(
    'removes a product that was $reason in the meantime',
    async ({ status, body }) => {
      renderCart();
      fireEvent.click(screen.getByText('add cube'));
      mockFetch.mockImplementation(async () => Response.json(body, { status }));

      reloadPage();

      await waitFor(() =>
        expect(screen.getByTestId('items')).toBeEmptyDOMElement(),
      );
    },
  );

  test('keeps the cart when the products cannot be refreshed', async () => {
    vi.spyOn(console, 'error').mockReturnValue();
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    mockFetch.mockRejectedValue(new Error('offline'));

    reloadPage();

    await waitFor(() => expect(console.error).toHaveBeenCalled());
    expect(screen.getByTestId('items')).toHaveTextContent('cubex1');
  });

  test.each(['not json', '{"items":[{"id":"cube"}]}', '[]'])(
    'starts with an empty cart when the stored one is damaged: %s',
    (serializedCart) => {
      vi.spyOn(console, 'error').mockReturnValue();
      renderCart();
      window.localStorage.setItem(CART_STORAGE_KEY, serializedCart);
      announceStorageChange();

      expect(screen.getByTestId('items')).toBeEmptyDOMElement();
      fireEvent.click(screen.getByText('add cube'));
      expect(screen.getByTestId('items')).toHaveTextContent('cubex1');
    },
  );

  test('still works when the browser cannot store the cart', () => {
    vi.spyOn(console, 'error').mockReturnValue();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    renderCart();
    fireEvent.click(screen.getByText('add cube'));

    expect(screen.getByTestId('items')).toHaveTextContent('cubex1');
  });

  test('follows the changes made in another tab', () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    const serializedCart = window.localStorage.getItem(CART_STORAGE_KEY) ?? '';

    window.localStorage.setItem(
      CART_STORAGE_KEY,
      serializedCart.replace('"quantity":1', '"quantity":4'),
    );
    announceStorageChange();
    expect(screen.getByTestId('items')).toHaveTextContent('cubex4');
    expect(screen.getByTestId('images')).toHaveTextContent('data:image');
    expect(mockFetch).not.toHaveBeenCalled();

    window.localStorage.removeItem(CART_STORAGE_KEY);
    announceStorageChange();
    expect(screen.getByTestId('items')).toBeEmptyDOMElement();
  });

  test('stores the removal of a product', () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('remove cube'));

    reloadPage();

    expect(screen.getByTestId('items')).toBeEmptyDOMElement();
  });

  test('empties the cart only once for each completed checkout', () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('complete'));
    expect(screen.getByTestId('items')).toBeEmptyDOMElement();

    reloadPage();
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('complete'));

    expect(screen.getByTestId('items')).toHaveTextContent('cubex1');
  });
});
