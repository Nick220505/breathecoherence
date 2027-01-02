import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';
import type { LocalizedCategory } from '@/features/categories/types';
import { productService } from '@/features/products/service';

import ProductsPage from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/i18n/navigation', () => ({
  redirect: mockRedirect,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: { getAll: vi.fn() },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getAll: vi.fn() },
}));
vi.mock('./components/product-table', () => ({
  ProductTable: ({
    categories,
    canChangeStatus,
    canDelete,
  }: {
    categories: LocalizedCategory[];
    canChangeStatus: boolean;
    canDelete: boolean;
  }) => (
    <div data-testid="product-table">
      {JSON.stringify({ canChangeStatus, canDelete })}
      <p>table: {categories.map(({ name }) => name).join()}</p>
    </div>
  ),
}));
vi.mock('./components/create-product-button', () => ({
  CreateProductButton: ({
    categories,
  }: {
    categories: LocalizedCategory[];
  }) => (
    <>
      <button>create</button>
      <p>button: {categories.map(({ name }) => name).join()}</p>
    </>
  ),
}));

describe('ProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productService.getAll).mockResolvedValue([]);
    vi.mocked(categoryService.getAll).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  test('gives an admin every action', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });

    render(await ProductsPage());

    expect(screen.getByTestId('product-table')).toHaveTextContent(
      JSON.stringify({ canChangeStatus: true, canDelete: true }),
    );
    expect(screen.getByRole('button', { name: 'create' })).toBeVisible();
  });

  test('gives an employee only the allowed actions', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    render(await ProductsPage());

    expect(screen.getByTestId('product-table')).toHaveTextContent(
      JSON.stringify({ canChangeStatus: false, canDelete: false }),
    );
    expect(
      screen.queryByRole('button', { name: 'create' }),
    ).toBeInTheDocument();
  });

  test('gives both product forms the categories in the language of the page', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });
    vi.mocked(categoryService.getAll).mockResolvedValue([
      {
        id: 'cat1',
        name: 'Candles',
        defaultName: 'Candles',
        description: 'Handmade candles.',
        slug: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);

    render(await ProductsPage());

    expect(categoryService.getAll).toHaveBeenCalledWith('en');
    expect(screen.getByText('table: Candles')).toBeInTheDocument();
    expect(screen.getByText('button: Candles')).toBeInTheDocument();
  });

  test('leaves a failed load of the categories to the error page', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });
    vi.mocked(categoryService.getAll).mockRejectedValue(
      new Error('The database is not available'),
    );

    await expect(ProductsPage()).rejects.toThrow(
      'The database is not available',
    );
  });
});
