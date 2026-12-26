import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import type { LocalizedProduct } from '@/features/products/types';

import { LivePurchase } from './live-purchase';

vi.mock('../live-product', () => ({
  getLiveProduct: (id: string) => Promise.resolve({ id, stock: 3 }),
}));
vi.mock('./product-purchase', () => ({
  ProductPurchase: ({ product }: { product: LocalizedProduct }) => (
    <button>
      buy {product.id}, {product.stock} left
    </button>
  ),
}));

afterEach(cleanup);

test('sells the product with its current stock', async () => {
  render(await LivePurchase({ productId: 'p1' }));

  expect(screen.getByRole('button', { name: 'buy p1, 3 left' })).toBeVisible();
});
