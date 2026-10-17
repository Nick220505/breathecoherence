import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { ProductStockBarChart } from './product-stock-bar-chart';

// Polyfill ResizeObserver for Radix UI
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="responsive-container">{children}</div>
  ),
  BarChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="bar-chart">{children}</div>
  ),
  Bar: () => <div data-testid="bar" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
  Tooltip: () => <div data-testid="tooltip" />,
}));

vi.mock('./product-stock-tooltip', () => ({
  ProductStockTooltip: () => <div data-testid="product-stock-tooltip" />,
}));

describe('ProductStockBarChart', () => {
  const mockData = [
    { id: '1', name: 'Product A', stock: 15 },
    { id: '2', name: 'Product B', stock: 5 },
  ];

  test('renders bar chart with data', () => {
    render(
      <ProductStockBarChart
        data={mockData}
        stockOverviewLabel="Stock Overview"
      />,
    );

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    expect(screen.getByText('Stock Overview')).toBeInTheDocument();
  });

  test('renders empty state with no data', () => {
    render(
      <ProductStockBarChart data={[]} stockOverviewLabel="Stock Overview" />,
    );

    // When no data, shows "no products found" message instead of chart
    expect(screen.getByText('Stock Overview')).toBeInTheDocument();
    expect(screen.getByText('noProductsFound')).toBeInTheDocument();
  });
});
