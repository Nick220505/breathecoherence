import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { DailyRevenueData } from '@/features/dashboard/types';

import { RevenueChart } from './revenue-chart';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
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
  Legend: () => <div data-testid="legend" />,
  Tooltip: () => <div data-testid="tooltip" />,
  XAxis: () => <div data-testid="x-axis" />,
  YAxis: () => <div data-testid="y-axis" />,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RevenueChart', () => {
  const revenue: DailyRevenueData[] = [
    {
      date: '2026-12-11',
      essencesCents: 2_500,
      geometryCents: 1_000,
      appointmentsCents: 5_000,
      taxCents: 200,
      appointments: 1,
    },
    {
      date: '2026-12-12',
      essencesCents: 0,
      geometryCents: 0,
      appointmentsCents: 0,
      taxCents: 0,
      appointments: 0,
    },
  ];

  test('renders the colored revenue chart and period options', () => {
    render(<RevenueChart data={revenue} />);

    expect(screen.getByTestId('bar-chart')).toBeInTheDocument();
    expect(screen.getAllByTestId('bar')).toHaveLength(3);
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'year' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('changes the selected reporting period', () => {
    render(<RevenueChart data={revenue} />);

    const weekButton = screen.getByRole('button', { name: 'week' });
    fireEvent.click(weekButton);

    expect(weekButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'year' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('shows a clear empty state when the selected period has no revenue', () => {
    const emptyRevenue = revenue.map((day) => ({
      ...day,
      essencesCents: 0,
      geometryCents: 0,
      appointmentsCents: 0,
    }));

    render(<RevenueChart data={emptyRevenue} />);

    expect(screen.getByText('noRevenue')).toBeInTheDocument();
  });
});
