import { Activity, useEffect } from 'react';
import { renderToString } from 'react-dom/server';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { Locale } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CART_STORAGE_KEY } from './constants';
import type { CartProduct, LocalizedProduct } from './types';
import { useCart } from './use-cart';

const mockFetch = vi.fn();

const cubePhoto =
  'https://store.public.blob.vercel-storage.com/products/cube.webp';

const cube: CartProduct = {
  id: 'cube',
  name: 'Cube',
  description: 'Earth element',
  priceCents: 1_999,
  stock: 5,
  imageUrl: cubePhoto,
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
};

const blend: CartProduct = {
  ...cube,
  id: 'custom-blend-1',
  name: 'Custom Blend',
  stock: 999,
  imageUrl: '/images/custom-blend.jpg',
  customBlend: {
    base: 'water',
    essenceIds: ['essence-1', 'essence-2'],
    essences: [
      { id: 'essence-1', name: 'Olive', stock: 2 },
      { id: 'essence-2', name: 'Aspen', stock: 5 },
    ],
  },
};

const olive: CartProduct = {
  ...cube,
  id: 'essence-1',
  name: 'Olive',
  stock: 2,
  imageUrl: null,
  base: 'water',
};

const buildEssence = (id: string): Partial<LocalizedProduct> => ({
  ...cube,
  id,
  name: id === 'essence-1' ? 'Olive' : 'Aspen',
  stock: id === 'essence-1' ? 2 : 5,
  imageUrl: null,
  category: {
    id: 'category-2',
    name: 'Flower Essence',
    defaultName: 'Flower Essence',
    description: '',
    slug: 'flower-essence',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  },
});

const respondWithProduct = async (url: string) =>
  Response.json(
    url.includes('essence-')
      ? buildEssence(url.includes('essence-1') ? 'essence-1' : 'essence-2')
      : cube,
  );

interface CartProbeProps {
  locale?: Locale;
}

const CartProbe = ({ locale = 'en' }: CartProbeProps) => {
  const {
    cart,
    cartChanges,
    isCartReady,
    total,
    addToCart,
    updateQuantity,
    removeFromCart,
    completeCheckout,
    dismissCartChanges,
    refreshCart,
  } = useCart();

  useEffect(() => {
    void refreshCart(locale);
  }, [refreshCart, locale]);

  return (
    <>
      <output data-testid="ready">{String(isCartReady)}</output>
      <output data-testid="total">{total}</output>
      <output data-testid="items">
        {cart.map((item) => `${item.id}x${item.quantity}`).join(',')}
      </output>
      <output data-testid="images">
        {cart.map((item) => item.imageUrl ?? 'none').join(',')}
      </output>
      <output data-testid="names">
        {cart.map((item) => item.name).join(',')}
      </output>
      <output data-testid="changes">
        {cartChanges
          .map(({ kind, name, quantity }) => `${kind} ${name} x${quantity}`)
          .join(',')}
      </output>
      <button onClick={() => addToCart(cube)}>add cube</button>
      <button onClick={() => addToCart(blend)}>add blend</button>
      <button onClick={() => addToCart(olive)}>add olive in water</button>
      <button onClick={() => addToCart({ ...olive, base: 'brandy' })}>
        add olive in brandy
      </button>
      <button onClick={() => updateQuantity('essence-1:water', 2)}>
        two olives in water
      </button>
      <button onClick={dismissCartChanges}>dismiss</button>
      <button onClick={() => removeFromCart('cube')}>remove cube</button>
      <button onClick={() => completeCheckout('order-1')}>complete</button>
    </>
  );
};

const CartSummary = () => {
  const { isCartReady, totalItems } = useCart();

  return (
    <output data-testid="summary">
      {isCartReady ? `${totalItems} items` : 'loading'}
    </output>
  );
};

const renderCart = (locale?: Locale) => render(<CartProbe locale={locale} />);

const announceStorageChange = () =>
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: CART_STORAGE_KEY }),
    );
  });

const reloadPage = (locale?: Locale) => {
  cleanup();
  renderCart(locale);
};

describe('useCart', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockImplementation(respondWithProduct);
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    mockFetch.mockReset();
  });

  test('is not ready while the page is rendered on the server', () => {
    const html = renderToString(<CartProbe />);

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
        `${cubePhoto},/images/custom-blend.jpg`,
      ),
    );
    expect(mockFetch.mock.calls.flat().toSorted()).toEqual([
      '/api/products/cube?locale=en',
      '/api/products/essence-1?locale=en',
      '/api/products/essence-2?locale=en',
    ]);
  });

  test('keeps a cart stored before the photos had a URL', async () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    fireEvent.click(screen.getByText('add blend'));
    const serializedCart = window.localStorage.getItem(CART_STORAGE_KEY) ?? '';
    window.localStorage.setItem(
      CART_STORAGE_KEY,
      serializedCart
        .replace(`"imageUrl":"${cubePhoto}"`, '"imageBase64":null')
        .replace('"imageUrl"', '"imageBase64"'),
    );

    reloadPage();

    expect(screen.getByTestId('items')).toHaveTextContent(
      'cubex1,custom-blend-1x1',
    );
    expect(screen.getByTestId('images')).toHaveTextContent(
      'none,/images/custom-blend.jpg',
    );
    await waitFor(() =>
      expect(screen.getByTestId('images')).toHaveTextContent(
        `${cubePhoto},/images/custom-blend.jpg`,
      ),
    );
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
    expect(screen.getByTestId('changes')).toHaveTextContent(
      'REDUCED Cube x3,PRICE_CHANGED Cube x3',
    );

    fireEvent.click(screen.getByText('dismiss'));
    reloadPage();
    expect(screen.getByTestId('changes')).toBeEmptyDOMElement();
  });

  test('shows the names in the language of the page', async () => {
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    mockFetch.mockImplementation(async (url: string) =>
      Response.json({ ...cube, name: url.endsWith('es') ? 'Cubo' : 'Cube' }),
    );

    reloadPage('es');

    await waitFor(() =>
      expect(screen.getByTestId('names')).toHaveTextContent('Cubo'),
    );
    expect(screen.getByTestId('changes')).toBeEmptyDOMElement();
  });

  test('keeps the bases of an essence apart and shares its stock', () => {
    renderCart();
    fireEvent.click(screen.getByText('add olive in water'));
    fireEvent.click(screen.getByText('add olive in brandy'));
    fireEvent.click(screen.getByText('add olive in brandy'));
    fireEvent.click(screen.getByText('two olives in water'));

    expect(screen.getByTestId('items')).toHaveTextContent(
      'essence-1x1,essence-1x1',
    );
  });

  test('does not add a blend when its essences are already in the cart', () => {
    renderCart();
    fireEvent.click(screen.getByText('add olive in water'));
    fireEvent.click(screen.getByText('add olive in brandy'));
    fireEvent.click(screen.getByText('add blend'));

    expect(screen.getByTestId('items')).toHaveTextContent(
      'essence-1x1,essence-1x1',
    );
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
      expect(screen.getByTestId('changes')).toHaveTextContent(
        'REMOVED Cube x0',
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
    expect(screen.getByTestId('images')).toHaveTextContent(cubePhoto);
    expect(mockFetch).not.toHaveBeenCalled();

    window.localStorage.removeItem(CART_STORAGE_KEY);
    announceStorageChange();
    expect(screen.getByTestId('items')).toBeEmptyDOMElement();
  });

  test('keeps the cart in memory until the last component that reads it leaves', () => {
    const { rerender } = render(
      <>
        <CartProbe />
        <CartSummary />
      </>,
    );
    fireEvent.click(screen.getByText('add cube'));
    window.localStorage.removeItem(CART_STORAGE_KEY);

    rerender(<CartProbe />);
    fireEvent.click(screen.getByText('add cube'));
    expect(screen.getByTestId('items')).toHaveTextContent('cubex2');

    window.localStorage.removeItem(CART_STORAGE_KEY);
    reloadPage();
    expect(screen.getByTestId('items')).toBeEmptyDOMElement();
  });

  test('updates a hidden page when it is shown again', () => {
    const { rerender } = render(
      <>
        <CartProbe />
        <Activity mode="visible">
          <CartSummary />
        </Activity>
      </>,
    );
    rerender(
      <>
        <CartProbe />
        <Activity mode="hidden">
          <CartSummary />
        </Activity>
      </>,
    );
    fireEvent.click(screen.getByText('add cube'));
    rerender(
      <>
        <CartProbe />
        <Activity mode="visible">
          <CartSummary />
        </Activity>
      </>,
    );

    expect(screen.getByTestId('summary')).toHaveTextContent('1 items');
  });

  test('hydrates a part of the page that arrives after the cart is ready', () => {
    const handleRecoverableError = vi.fn();
    const container = document.createElement('div');
    container.innerHTML = renderToString(<CartSummary />);
    document.body.append(container);
    renderCart();
    fireEvent.click(screen.getByText('add cube'));
    expect(screen.getByTestId('summary')).toHaveTextContent('loading');

    render(<CartSummary />, {
      container,
      hydrate: true,
      onRecoverableError: handleRecoverableError,
    });

    expect(screen.getByTestId('summary')).toHaveTextContent('1 items');
    expect(handleRecoverableError).not.toHaveBeenCalled();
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
