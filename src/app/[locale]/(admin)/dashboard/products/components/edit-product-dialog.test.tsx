import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { ProductWithCategory } from '@/features/products/types';

import { EditProductDialog } from './edit-product-dialog';

const { mockRefresh, translate } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  translate: Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => translate,
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('EditProductDialog', () => {
  const product: ProductWithCategory = {
    id: '1',
    name: 'Lavender candle',
    description: 'A handmade lavender candle.',
    priceCents: 1_234,
    stock: 5,
    imageBase64: '',
    categoryId: 'cat1',
    category: {
      id: 'cat1',
      name: 'Candles',
      description: 'Handmade candles.',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('saves the product in cents, closes the dialog and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    vi.mocked(fetch)
      .mockResolvedValueOnce(Response.json([product.category]))
      .mockResolvedValueOnce(Response.json(product));
    render(
      <EditProductDialog product={product} open onOpenChange={onOpenChange} />,
    );

    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenLastCalledWith(
      '/api/products/1?locale=en',
      expect.objectContaining({
        method: 'PUT',
        body: expect.stringContaining('"priceCents":1234'),
      }),
    );
  });
});
