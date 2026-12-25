import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { Category } from '@/features/categories/schema';

import { CategoryFormDialog } from './category-form-dialog';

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

describe('CategoryFormDialog for a new category', () => {
  const submitCategory = async () => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('name'), 'Candles');
    await user.type(
      screen.getByLabelText('description'),
      'Handmade candles for quiet evenings.',
    );
    await user.click(screen.getByRole('button', { name: 'create.save' }));
  };

  test('creates the category, closes the dialog and refreshes the table', async () => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ id: '1', name: 'Candles' }, { status: 201 }),
    );
    render(<CategoryFormDialog open onOpenChange={onOpenChange} />);

    await submitCategory();

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      '/api/categories?locale=en',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(screen.getByLabelText('name')).toHaveValue('');
  });

  test('shows the error and keeps the dialog open when the request fails', async () => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { error: 'Conflict', errorCode: 'CategoryNameAlreadyExistsError' },
        { status: 409 },
      ),
    );
    render(<CategoryFormDialog open onOpenChange={onOpenChange} />);

    await submitCategory();

    expect(
      await screen.findByText('CategoryNameAlreadyExistsError'),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe('CategoryFormDialog for an existing category', () => {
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
      <CategoryFormDialog
        category={category}
        open
        onOpenChange={onOpenChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'edit.save' }));

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenCalledExactlyOnceWith(
      '/api/categories/1?locale=en',
      expect.objectContaining({ method: 'PUT' }),
    );
  });
});
