import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import type { OrderStatus } from '@/features/orders/schema';

import { OrderStatusPieChart } from './order-status-pie-chart';

// Polyfill ResizeObserver for Radix UI
class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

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
  PieChart: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="pie-chart">{children}</div>
  ),
  Pie: () => <div data-testid="pie" />,
  Cell: () => <div data-testid="cell" />,
  Tooltip: () => <div data-testid="tooltip" />,
  Label: () => <div data-testid="label" />,
}));

vi.mock('./order-status-tooltip', () => ({
  OrderStatusTooltip: () => <div data-testid="order-status-tooltip" />,
}));

describe('OrderStatusPieChart', () => {
  const mockData: Array<{
    status: OrderStatus;
    count: number;
    percentage: string;
    fill: string;
    translatedStatus: string;
  }> = [
    {
      status: 'PENDING',
      count: 5,
      percentage: '50.0',
      fill: 'var(--status-pending-accent)',
      translatedStatus: 'Pending',
    },
    {
      status: 'PAID',
      count: 5,
      percentage: '50.0',
      fill: 'var(--status-paid-accent)',
      translatedStatus: 'Paid',
    },
  ];

  test('renders pie chart with data', () => {
    render(<OrderStatusPieChart data={mockData} />);

    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
  });

  test('renders empty chart with no data', () => {
    render(<OrderStatusPieChart data={[]} />);

    // Chart renders even with no data
    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
  });
});
