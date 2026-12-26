import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ProductPurchase } from './product-purchase';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const mockAddToCart = vi.hoisted(() => vi.fn(() => true));

vi.mock('@/features/products/use-cart', () => ({
  useCart: () => ({
    addToCart: mockAddToCart,
    canAddToCart: () => true,
  }),
}));

vi.mock('./add-to-cart-button', () => ({
  AddToCartButton: ({ onClick }: { onClick: () => void }) => (
    <button onClick={onClick}>Add to Cart</button>
  ),
}));

describe('ProductPurchase', () => {
  afterEach(() => {
    cleanup();
  });

  test.each([
    {
      name: 'Geometría sagrada',
      slug: 'sacred-geometry',
      asksForBase: false,
    },
    {
      name: 'Esencia floral',
      slug: 'flower-essence',
      asksForBase: true,
    },
    { name: 'Velas', slug: null, asksForBase: false },
  ])('offers a base for $name: $asksForBase', ({ name, slug, asksForBase }) => {
    render(
      <ProductPurchase
        product={{
          id: '1',
          name: 'Producto',
          description: '',
          categoryId: 'cat1',
          priceCents: 1_000,
          stock: 5,
          minStock: 5,
          isActive: true,
          imageUrl: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          category: {
            id: 'cat1',
            name,
            defaultName: 'Any name',
            description: '',
            slug,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        }}
      />,
    );

    expect(screen.queryAllByRole('radiogroup', { name: 'label' })).toHaveLength(
      asksForBase ? 1 : 0,
    );
  });

  test('adds a flower essence with the chosen base', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    render(
      <ProductPurchase
        product={{
          id: 'olive',
          name: 'Olivo',
          description: '',
          categoryId: 'cat1',
          priceCents: 1_000,
          stock: 5,
          minStock: 0,
          isActive: true,
          imageUrl: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          category: {
            id: 'cat1',
            name: 'Esencia floral',
            defaultName: 'Flower Essence',
            description: '',
            slug: 'flower-essence',
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        }}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Add to Cart' }));
    expect(screen.getByRole('alert')).toHaveTextContent('baseRequired');
    expect(mockAddToCart).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: /water\.name/ }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add to Cart' }));

    await waitFor(() =>
      expect(mockAddToCart).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'olive', name: 'Olivo', base: 'water' }),
      ),
    );
  });
});
