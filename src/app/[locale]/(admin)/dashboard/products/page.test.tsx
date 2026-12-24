import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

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
vi.mock('@/features/products/service', () => ({
  productService: { getAll: vi.fn() },
}));
vi.mock('./components/product-table', () => ({
  ProductTable: ({ isAdmin }: { isAdmin: boolean }) => (
    <div data-testid="product-table">{String(isAdmin)}</div>
  ),
}));
vi.mock('./components/create-product-button', () => ({
  CreateProductButton: () => <button>create</button>,
}));

describe('ProductsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productService.getAll).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  test('gives an admin every action', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });

    render(await ProductsPage());

    expect(screen.getByTestId('product-table')).toHaveTextContent('true');
    expect(screen.getByRole('button', { name: 'create' })).toBeVisible();
  });

  test('gives an employee only the allowed actions', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    render(await ProductsPage());

    expect(screen.getByTestId('product-table')).toHaveTextContent('false');
    expect(
      screen.queryByRole('button', { name: 'create' }),
    ).toBeInTheDocument();
  });
});
