import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { ProductStockBarChart } from './product-stock-bar-chart';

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
    { id: '1', name: 'Product A', stock: 15, minStock: 5 },
    { id: '2', name: 'Product B', stock: 5, minStock: 5 },
  ];

  test('renders bar chart with data', () => {
    render(<ProductStockBarChart data={mockData} />);

    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
    expect(screen.getByText('stockOverview')).toBeInTheDocument();
  });

  test('renders empty state with no data', () => {
    render(<ProductStockBarChart data={[]} />);

    expect(screen.getByText('stockOverview')).toBeInTheDocument();
    expect(screen.getByText('noProductsFound')).toBeInTheDocument();
  });
});
