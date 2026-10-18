import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { ProductWithCategory } from '@/features/products/types';

import { DeleteProductDialog } from './delete-product-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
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
    price: 10,
    stock: 15,
    imageBase64: '',
    categoryId: 'cat1',
    category: {
      id: 'cat1',
      name: 'Category A',
      description: '',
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

  test('deletes product on confirm', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(mockProduct), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <DeleteProductDialog
        product={mockProduct}
        open={true}
        onOpenChange={onOpenChange}
      />,
    );

    const confirmButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(confirmButton);

    expect(fetch).toHaveBeenCalledWith('/api/products/1', {
      method: 'DELETE',
    });
  });
});
