import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { Category } from '@/features/categories/schema';

import { DeleteCategoryDialog } from './delete-category-dialog';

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

describe('DeleteCategoryDialog', () => {
  const mockCategory: Category = {
    id: '1',
    name: 'Test Category',
    description: 'Test Description',
    slug: null,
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

  test('deletes category on confirm and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();

    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }));

    render(
      <DeleteCategoryDialog
        category={mockCategory}
        open={true}
        onOpenChange={onOpenChange}
      />,
    );

    const confirmButton = screen.getByRole('button', { name: 'confirmDelete' });
    await user.click(confirmButton);

    expect(fetch).toHaveBeenCalledWith('/api/categories/1?locale=en', {
      method: 'DELETE',
    });
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
