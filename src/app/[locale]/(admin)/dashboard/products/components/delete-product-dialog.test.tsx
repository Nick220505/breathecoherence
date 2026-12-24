import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { ProductWithCategory } from '@/features/products/types';

import { DeleteProductDialog } from './delete-product-dialog';

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DeleteProductDialog', () => {
  const mockProduct: ProductWithCategory = {
    id: '1',
    name: 'Test Product',
    description: 'Test Description',
    priceCents: 1_000,
    stock: 15,
    minStock: 5,
    isActive: true,
    imageBase64: '',
    categoryId: 'cat1',
    category: {
      id: 'cat1',
      name: 'Category A',
      description: '',
      slug: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('renders dialog with product info', () => {
    render(
      <DeleteProductDialog
        product={mockProduct}
        open={true}
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByText('deleteConfirmTitle')).toBeInTheDocument();
    expect(screen.getByText('deleteConfirmDescription')).toBeInTheDocument();
  });

  test('deletes product on confirm and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }));

    render(
      <DeleteProductDialog
        product={mockProduct}
        open={true}
        onOpenChange={onOpenChange}
      />,
    );

    const confirmButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(confirmButton);

    expect(fetch).toHaveBeenCalledWith('/api/products/1?locale=en', {
      method: 'DELETE',
    });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
