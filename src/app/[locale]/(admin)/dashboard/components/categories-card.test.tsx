import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi, beforeEach } from 'vitest';

import { CategoriesCard } from './categories-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/categories/service', () => ({
  categoryService: {
    getCount: vi.fn().mockResolvedValue(5),
  },
}));

describe('CategoriesCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders category count', async () => {
    const { categoryService } = await import('@/features/categories/service');
    vi.mocked(categoryService.getCount).mockResolvedValue(10);

    const Component = await CategoriesCard();
    render(Component);

    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('categoriesLabel')).toBeInTheDocument();
  });
});
