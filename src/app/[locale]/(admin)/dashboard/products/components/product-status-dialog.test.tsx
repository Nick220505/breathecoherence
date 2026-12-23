import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { ProductWithCategory } from '@/features/products/types';

import { ProductStatusDialog } from './product-status-dialog';

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('next-intl', () => ({
  useLocale: () => 'es',
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.stubGlobal('fetch', vi.fn());

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const product: ProductWithCategory = {
  id: '1',
  name: 'Lavender candle',
  description: 'A handmade lavender candle.',
  priceCents: 1_234,
  stock: 5,
  minStock: 5,
  isActive: true,
  imageBase64: '',
  categoryId: 'cat1',
  category: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('ProductStatusDialog', () => {
  test.each([
    { isActive: true, action: 'deactivate' },
    { isActive: false, action: 'activate' },
  ])('asks before it can $action the product', async ({ isActive, action }) => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(product));
    render(
      <ProductStatusDialog
        product={{ ...product, isActive }}
        open
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByText(`${action}.description`)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: `${action}.confirm` }),
    );

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledWith(
      '/api/products/1?locale=es',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ isActive: !isActive }),
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test('shows the error and stays open when the change fails', async () => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { error: 'Not found', errorCode: 'ProductNotFoundError' },
        { status: 404 },
      ),
    );
    render(
      <ProductStatusDialog
        product={product}
        open
        onOpenChange={onOpenChange}
      />,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'deactivate.confirm' }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('ProductNotFoundError'),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
