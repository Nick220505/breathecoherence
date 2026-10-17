import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

import { ProductsCard } from './products-card';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
}));

vi.mock('@/features/products/service', () => ({
  productService: {
    getCount: vi.fn().mockResolvedValue(8),
  },
}));

describe('ProductsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('renders product count', async () => {
    const { productService } = await import('@/features/products/service');
    vi.mocked(productService.getCount).mockResolvedValue(12);

    const Component = await ProductsCard();
    render(Component);

    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('productsLabel')).toBeInTheDocument();
  });
});
