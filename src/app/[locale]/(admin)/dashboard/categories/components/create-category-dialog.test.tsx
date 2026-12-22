import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { CreateCategoryDialog } from './create-category-dialog';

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

describe('CreateCategoryDialog', () => {
  const submitCategory = async () => {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('name'), 'Candles');
    await user.type(
      screen.getByLabelText('description'),
      'Handmade candles for quiet evenings.',
    );
    await user.click(screen.getByRole('button', { name: 'add' }));
  };

  test('creates the category, closes the dialog and refreshes the table', async () => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ id: '1', name: 'Candles' }, { status: 201 }),
    );
    render(<CreateCategoryDialog open onOpenChange={onOpenChange} />);

    await submitCategory();

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  test('shows the error and keeps the dialog open when the request fails', async () => {
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json(
        { error: 'Conflict', errorCode: 'CategoryNameAlreadyExistsError' },
        { status: 409 },
      ),
    );
    render(<CreateCategoryDialog open onOpenChange={onOpenChange} />);

    await submitCategory();

    expect(
      await screen.findByText('CategoryNameAlreadyExistsError'),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
