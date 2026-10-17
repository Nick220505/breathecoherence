import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { ProductStockChart } from './product-stock-chart';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
  getLocale: () => 'en',
}));

vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getProductStockData: () => [
      { name: 'Product 1', stock: 10 },
      { name: 'Product 2', stock: 25 },
      { name: 'Product 3', stock: 0 },
    ],
  },
}));

vi.mock('./product-stock-bar-chart', () => ({
  ProductStockBarChart: () => <div data-testid="bar-chart">Chart</div>,
}));

describe('ProductStockChart', () => {
  afterEach(() => {
    cleanup();
  });

  test('renders product stock chart', async () => {
    const component = await ProductStockChart();
    render(component);
    expect(screen.getByText('inStock')).toBeInTheDocument();
    expect(screen.getByText('lowStock')).toBeInTheDocument();
    expect(screen.getByText('outOfStock')).toBeInTheDocument();
  });
});
