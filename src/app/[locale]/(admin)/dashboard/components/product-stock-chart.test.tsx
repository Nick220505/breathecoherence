import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ProductStockChart } from './product-stock-chart';

vi.mock('next-intl/server', () => ({
  getTranslations: () => (key: string) => key,
  getLocale: () => 'en',
}));

vi.mock('@/features/dashboard/service', () => ({
  dashboardService: {
    getProductStockData: () => [
      { name: 'Product 1', stock: 10, minStock: 15 },
      { name: 'Product 2', stock: 6, minStock: 5 },
      { name: 'Product 3', stock: 7, minStock: 5 },
      { name: 'Product 4', stock: 8, minStock: 5 },
      { name: 'Product 5', stock: 0, minStock: 5 },
      { name: 'Product 6', stock: 0, minStock: 0 },
    ],
  },
}));

vi.mock('./product-stock-bar-chart', () => ({
  ProductStockBarChart: () => <div data-testid="bar-chart">Chart</div>,
}));

vi.mock('./auto-refresh', () => ({
  AutoRefresh: () => <div data-testid="auto-refresh" />,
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
    expect(screen.getByTestId('auto-refresh')).toBeInTheDocument();
  });

  test('counts every product with its own minimum stock', async () => {
    render(await ProductStockChart());

    expect(screen.getByText('inStock').parentElement).toHaveTextContent('3');
    expect(screen.getByText('lowStock').parentElement).toHaveTextContent('1');
    expect(screen.getByText('outOfStock').parentElement).toHaveTextContent('2');
  });
});
