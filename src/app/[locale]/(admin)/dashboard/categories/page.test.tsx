import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { categoryService } from '@/features/categories/service';

import CategoriesPage from './page';

const { mockGetSession, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: () => Promise.resolve((key: string) => key),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession },
}));
vi.mock('@/features/categories/service', () => ({
  categoryService: { getAll: vi.fn() },
}));
vi.mock('./components/category-table', () => ({
  CategoryTable: ({
    canManageCategories,
  }: {
    canManageCategories: boolean;
  }) => <div data-testid="category-table">{String(canManageCategories)}</div>,
}));
vi.mock('./components/create-category-button', () => ({
  CreateCategoryButton: () => <button>create</button>,
}));

describe('CategoriesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryService.getAll).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  test('gives an admin every action', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'ADMIN' } });

    render(await CategoriesPage());

    expect(screen.getByTestId('category-table')).toHaveTextContent('true');
    expect(screen.getByRole('button', { name: 'create' })).toBeVisible();
  });

  test('gives an employee only the allowed actions', async () => {
    mockGetSession.mockResolvedValue({ user: { role: 'EMPLOYEE' } });

    render(await CategoriesPage());

    expect(screen.getByTestId('category-table')).toHaveTextContent('false');
    expect(
      screen.queryByRole('button', { name: 'create' }),
    ).not.toBeInTheDocument();
  });
});
