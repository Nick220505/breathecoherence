import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { SalesOverviewBarChart } from './sales-overview-bar-chart';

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

vi.mock('./sales-overview-tooltip', () => ({
  SalesOverviewTooltip: () => <div data-testid="sales-overview-tooltip" />,
}));

afterEach(() => {
  cleanup();
});

describe('SalesOverviewBarChart', () => {
  const mockData = [
    { date: '2024-01-01', revenue: 100, orders: 5 },
    { date: '2024-01-02', revenue: 200, orders: 10 },
    { date: '2024-01-03', revenue: 150, orders: 8 },
  ];

  test('renders bar chart with data', () => {
    render(<SalesOverviewBarChart data={mockData} />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });

  test('renders empty chart with no data', () => {
    render(<SalesOverviewBarChart data={[]} />);

    // Chart renders even with no data
    expect(screen.getAllByTestId('bar-chart')).toHaveLength(1);
  });
});
