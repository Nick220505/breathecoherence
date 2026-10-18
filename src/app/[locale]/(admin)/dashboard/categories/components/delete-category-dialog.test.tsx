import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import type { Category } from '@/features/categories/schema';

import { DeleteCategoryDialog } from './delete-category-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

global.fetch = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('DeleteCategoryDialog', () => {
  const mockCategory: Category = {
    id: '1',
    name: 'Test Category',
    description: 'Test Description',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('renders dialog with category info', () => {
    render(
      <DeleteCategoryDialog
        category={mockCategory}
        open={true}
        onOpenChange={vi.fn()}
      />,
    );

    expect(screen.getByText('deleteConfirmTitle')).toBeInTheDocument();
    expect(screen.getByText('deleteConfirmDescription')).toBeInTheDocument();
  });

  test('deletes category on confirm', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(mockCategory), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    render(
      <DeleteCategoryDialog
        category={mockCategory}
        open={true}
        onOpenChange={onOpenChange}
      />,
    );

    const confirmButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(confirmButton);

    expect(fetch).toHaveBeenCalledWith('/api/categories/1', {
      method: 'DELETE',
    });
  });
});
