import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { Category } from '@/features/categories/schema';

import { EditCategoryDialog } from './edit-category-dialog';

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('EditCategoryDialog', () => {
  const category: Category = {
    id: '1',
    name: 'Candles',
    description: 'Handmade candles for quiet evenings.',
    slug: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  test('saves the category, closes the dialog and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(category));
    render(
      <EditCategoryDialog
        category={category}
        open
        onOpenChange={onOpenChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'edit' }));

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
