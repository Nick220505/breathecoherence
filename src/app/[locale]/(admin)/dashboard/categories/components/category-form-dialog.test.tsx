import { startTransition, Suspense, use, useState } from 'react';
import { act, render, screen, cleanup, waitFor } from '@testing-library/react';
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
  vi.resetAllMocks();
});

interface CategoryNamesProps {
  names: Promise<string[]>;
}

const CategoryNames = ({ names }: Readonly<CategoryNamesProps>) => (
  <p>{use(names).join(', ') || 'No categories'}</p>
);

interface CategoryPageProps {
  refreshedNames: Promise<string[]>;
}

const savedNames = Promise.resolve<string[]>([]);

const CategoryPage = ({ refreshedNames }: Readonly<CategoryPageProps>) => {
  const [names, setNames] = useState(savedNames);
  const [isOpen, setIsOpen] = useState(true);
  mockRefresh.mockImplementation(() =>
    startTransition(() => setNames(refreshedNames)),
  );

  return (
    <Suspense>
      <CategoryNames names={names} />
      <CategoryFormDialog open={isOpen} onOpenChange={setIsOpen} />
    </Suspense>
  );
};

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
    await waitFor(() => expect(screen.getByLabelText('name')).toHaveValue(''));
  });

  test('stays open and busy until the table has the new category', async () => {
    const { promise, resolve } = Promise.withResolvers<string[]>();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ id: '1', name: 'Candles' }, { status: 201 }),
    );
    await act(async () => render(<CategoryPage refreshedNames={promise} />));

    await submitCategory();
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('name')).toHaveValue('Candles');
    expect(
      screen.getByRole('button', { name: 'create.saving' }),
    ).toBeDisabled();
    expect(screen.getByText('No categories')).toBeInTheDocument();

    await act(async () => resolve(['Candles']));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Candles')).toBeInTheDocument();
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
    expect(screen.getByLabelText('name')).toBeInvalid();
    expect(screen.getByLabelText('name')).toHaveFocus();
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
