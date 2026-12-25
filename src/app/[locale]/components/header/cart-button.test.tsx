import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { CART_STORAGE_KEY } from '@/features/products/constants';
import type { CartItem } from '@/features/products/types';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { CartButton } from './cart-button';

const { mockFetch, mockPush } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockPush: vi.fn(),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));

const olive: CartItem = {
  id: 'olive',
  name: 'Olivo',
  description: 'Esencia de olivo',
  priceCents: 1200,
  stock: 3,
  imageUrl: null,
  categoryId: 'category-1',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  base: 'water',
  quantity: 1,
};

const buildProductResponse = (overrides = {}) =>
  Response.json({
    ...olive,
    category: { name: 'Esencia Floral', slug: 'flower-essence' },
    ...overrides,
  });

const openCart = (items: CartItem[]) => {
  window.localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({ items, changes: [], completedCheckoutId: null }),
  );
  const { rerender } = render(
    <NextIntlClientProvider locale="es" messages={es}>
      <CartButton />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: /Abrir carrito/ }));
  return { rerender };
};

describe('CartButton', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockImplementation(async () => buildProductResponse());
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  test('says that the cart is empty', () => {
    openCart([]);

    expect(screen.getByText('Tu carrito está vacío')).toBeInTheDocument();
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument();
  });

  test('shows the subtotal and when the tax is calculated', () => {
    openCart([{ ...olive, quantity: 2 }]);

    expect(screen.getByText('Subtotal').parentElement).toHaveTextContent(
      /24,00/,
    );
    expect(
      screen.getByText('El impuesto se calcula al pagar.'),
    ).toBeInTheDocument();
  });

  test('shows two bases of an essence that share its stock', () => {
    openCart([olive, { ...olive, base: 'brandy' }]);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Aumentar la cantidad de Olivo (Base: Agua)',
      }),
    );

    expect(
      screen.getByRole('button', {
        name: 'Aumentar la cantidad de Olivo (Base: Agua)',
      }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', {
        name: 'Aumentar la cantidad de Olivo (Base: Brandy)',
      }),
    ).toHaveAccessibleDescription('Cantidad máxima alcanzada');
    expect(screen.getAllByText('Cantidad máxima alcanzada')).toHaveLength(2);
  });

  test('is one button that says how many products it has and whether it is open', () => {
    openCart([{ ...olive, quantity: 2 }]);

    const cartButton = screen.getByRole('button', {
      name: 'Abrir carrito, 2 productos',
      hidden: true,
    });
    expect(cartButton).toHaveAttribute('aria-expanded', 'true');
    expect(cartButton.parentElement).not.toHaveAttribute('tabindex');
  });

  test('cannot go below one unit', () => {
    openCart([olive]);

    expect(
      screen.getByRole('button', {
        name: 'Reducir la cantidad de Olivo (Base: Agua)',
      }),
    ).toBeDisabled();
  });

  test('removes a product once its animation ends', async () => {
    const { promise, resolve } = Promise.withResolvers<Animation>();
    const getAnimations = vi
      .spyOn(Element.prototype, 'getAnimations')
      .mockReturnValue([{ finished: promise } as Animation]);
    openCart([olive]);

    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar Olivo (Base: Agua)' }),
    );
    expect(screen.getByText('Subtotal')).toBeInTheDocument();

    resolve({} as Animation);
    expect(
      await screen.findByText('Tu carrito está vacío'),
    ).toBeInTheDocument();
    getAnimations.mockRestore();
  });

  test('asks for the products again when the language changes', async () => {
    mockFetch.mockImplementation(async (url: string) =>
      buildProductResponse({ name: url.endsWith('=en') ? 'Olive' : 'Olivo' }),
    );
    const { rerender } = openCart([olive]);

    rerender(
      <NextIntlClientProvider locale="en" messages={en}>
        <CartButton />
      </NextIntlClientProvider>,
    );

    expect(
      await screen.findByRole('button', { name: /^Remove Olive/ }),
    ).toBeInTheDocument();
  });

  test('closes the cart when the customer goes to the checkout', async () => {
    openCart([olive]);

    fireEvent.click(
      screen.getByRole('button', { name: es.CartButton.checkout }),
    );

    expect(mockPush).toHaveBeenCalledWith('/checkout');
    await waitFor(() =>
      expect(screen.queryByText('Subtotal')).not.toBeInTheDocument(),
    );
  });

  test('tells the customer what changed until it is dismissed', async () => {
    mockFetch.mockImplementation(async () =>
      buildProductResponse({ stock: 1, priceCents: 1500 }),
    );
    openCart([{ ...olive, quantity: 3 }]);

    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Tu carrito cambió');
    expect(notice).toHaveTextContent(
      /Ahora solo hay 1 disponible de Olivo · Base: Agua/,
    );
    expect(notice).toHaveTextContent(/El precio de Olivo.* ahora es 15,00/);

    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    await waitFor(() => expect(notice).not.toBeInTheDocument());
  });
});
