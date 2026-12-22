import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, vi, afterEach } from 'vitest';

import { SalesOverviewBarChart } from './sales-overview-bar-chart';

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
  Legend: () => <div data-testid="legend" />,
}));

vi.mock('./sales-overview-tooltip', () => ({
  SalesOverviewTooltip: () => <div data-testid="sales-overview-tooltip" />,
}));

afterEach(() => {
  cleanup();
});

describe('SalesOverviewBarChart', () => {
  const mockData = [
    { date: '2024-01-01', revenueCents: 10_000, orders: 5 },
    { date: '2024-01-02', revenueCents: 20_000, orders: 10 },
    { date: '2024-01-03', revenueCents: 15_000, orders: 8 },
  ];

  test('renders bar chart with data', () => {
    render(<SalesOverviewBarChart data={mockData} />);

    expect(screen.getByTestId('responsive-container')).toBeInTheDocument();
    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
  });

  test('renders empty chart with no data', () => {
    render(<SalesOverviewBarChart data={[]} />);

    expect(screen.getByText('noSales')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  test('changes the selected sales period', () => {
    render(<SalesOverviewBarChart data={mockData} />);

    const monthButton = screen.getByRole('button', { name: 'month' });
    fireEvent.click(monthButton);

    expect(monthButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'week' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});
