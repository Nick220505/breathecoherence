import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { CartItem } from '@/features/products/types';
import en from '@/messages/en.json';

import { CartLine } from './cart-line';

const { mockCart } = vi.hoisted(() => ({
  mockCart: {
    canAddToCart: vi.fn(),
    removeFromCart: vi.fn(),
    updateQuantity: vi.fn(),
  },
}));

vi.mock('@/features/products/use-cart', () => ({ useCart: () => mockCart }));

const pyramid: CartItem = {
  id: 'pyramid',
  name: 'Copper Pyramid',
  description: 'A copper pyramid',
  priceCents: 4_500,
  stock: 5,
  imageUrl: null,
  categoryId: 'geometry',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  quantity: 2,
};

const blend: CartItem = {
  ...pyramid,
  id: 'blend-1',
  name: 'Custom Blend',
  customBlend: {
    base: 'brandy',
    essenceIds: ['olive', 'pine'],
    essences: [
      { id: 'olive', name: 'Olive', stock: 5 },
      { id: 'pine', name: 'Pine', stock: 5 },
    ],
  },
};

const renderLine = (item: CartItem) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CartLine item={item} />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  mockCart.canAddToCart.mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('CartLine', () => {
  test('shows the product, its unit price and the quantity', () => {
    renderLine(pyramid);

    expect(
      screen.getByRole('heading', { name: 'Copper Pyramid' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/\$45\.00/)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  test('shows the product photo when it has one', () => {
    renderLine({ ...pyramid, imageUrl: '/pyramid.png' });

    expect(screen.getByRole('img', { name: 'Copper Pyramid' })).toHaveAttribute(
      'src',
      expect.stringContaining('pyramid.png'),
    );
  });

  test('changes the quantity one unit at a time', async () => {
    const user = userEvent.setup();
    renderLine(pyramid);

    await user.click(
      screen.getByRole('button', {
        name: 'Increase quantity of Copper Pyramid',
      }),
    );
    expect(mockCart.updateQuantity).toHaveBeenLastCalledWith('pyramid', 3);

    await user.click(
      screen.getByRole('button', {
        name: 'Decrease quantity of Copper Pyramid',
      }),
    );
    expect(mockCart.updateQuantity).toHaveBeenLastCalledWith('pyramid', 1);
  });

  test('does not go below one unit', () => {
    renderLine({ ...pyramid, quantity: 1 });

    expect(
      screen.getByRole('button', {
        name: 'Decrease quantity of Copper Pyramid',
      }),
    ).toBeDisabled();
  });

  test('explains why no more units can be added', () => {
    mockCart.canAddToCart.mockReturnValue(false);
    renderLine(pyramid);

    const increase = screen.getByRole('button', {
      name: 'Increase quantity of Copper Pyramid',
    });
    expect(increase).toBeDisabled();
    expect(increase).toHaveAccessibleDescription('Maximum quantity reached');
  });

  test('does not mention a limit while there is stock left', () => {
    renderLine(pyramid);

    expect(
      screen.queryByText('Maximum quantity reached'),
    ).not.toBeInTheDocument();
  });

  test('removes the line of the chosen base, not every line of the product', async () => {
    const user = userEvent.setup();
    renderLine({ ...pyramid, name: 'Olive', base: 'water' });

    await user.click(
      screen.getByRole('button', { name: 'Remove Olive (Base: Water)' }),
    );

    await waitFor(() =>
      expect(mockCart.removeFromCart).toHaveBeenCalledExactlyOnceWith(
        'pyramid:water',
      ),
    );
  });

  test('names a custom blend by its essences and base', () => {
    renderLine(blend);

    expect(
      screen.getByRole('heading', {
        name: /Custom Blend \(Olive, Pine\)\s*Base: Brandy/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Remove Custom Blend (Olive, Pine) (Base: Brandy)',
      }),
    ).toBeInTheDocument();
  });
});
