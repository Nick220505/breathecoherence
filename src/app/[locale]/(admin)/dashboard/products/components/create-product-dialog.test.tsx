import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { CreateProductDialog } from './create-product-dialog';

const { mockRefresh, translate } = vi.hoisted(() => ({
  mockRefresh: vi.fn(),
  translate: Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => translate,
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ refresh: mockRefresh }),
}));

vi.stubGlobal('fetch', vi.fn());

afterEach(() => {
  cleanup();
  vi.mocked(fetch).mockReset();
  vi.clearAllMocks();
});

describe('CreateProductDialog', () => {
  test('explains every missing field and sends nothing', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
    render(<CreateProductDialog open />);

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    for (const field of [
      'name',
      'description',
      'categoryId',
      'price',
      'stock',
    ]) {
      expect(
        await screen.findByText(`validation.${field}`),
      ).toBeInTheDocument();
    }
    expect(screen.queryByText('validation.minStock')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test('says that a category is needed when there is none', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json([]));
    render(<CreateProductDialog open />);

    expect(await screen.findByText('noCategories')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'goToCategories' }),
    ).toHaveAttribute('href', '/dashboard/categories');
  });

  test('does not ask for a category while there are some', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json([{ id: 'cat-1', name: 'Candles' }]),
    );
    render(<CreateProductDialog open />);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    expect(screen.queryByText('noCategories')).not.toBeInTheDocument();
  });
});
