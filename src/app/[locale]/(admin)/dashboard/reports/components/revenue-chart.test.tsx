import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { RevenueChartData } from '@/features/dashboard/types';
import messages from '@/messages/es.json';

import { RevenueChart } from './revenue-chart';

interface MockBarChartProps {
  data: { label: string }[];
  children: React.ReactNode;
}

vi.mock('recharts', () => ({
  BarChart: ({ data, children }: MockBarChartProps) => (
    <div data-testid="bar-chart">
      {data.map(({ label }) => (
        <span key={label} data-testid="label">
          {label}
        </span>
      ))}
      {children}
    </div>
  ),
  Bar: ({ name, fill }: { name: string; fill: string }) => (
    <span data-testid="bar" data-fill={fill}>
      {name}
    </span>
  ),
  Legend: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));

const categories = [
  { id: 'essences', name: 'Esencias Florales' },
  { id: 'geometry', name: 'Geometría Sagrada' },
  { id: 'candles', name: 'Velas' },
];

const renderChart = (data: RevenueChartData) =>
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <RevenueChart data={data} categories={categories} />
    </NextIntlClientProvider>,
  );

const getBars = () =>
  screen.getAllByTestId('bar').map(({ textContent, dataset }) => ({
    name: textContent,
    fill: dataset.fill,
  }));

afterEach(() => {
  cleanup();
});

describe('RevenueChart', () => {
  test('draws the categories with income under their translated names', () => {
    renderChart({
      granularity: 'month',
      points: [
        {
          date: '2026-03',
          categoryCents: { essences: 1000, geometry: 500, candles: 300 },
          uncategorizedCents: 200,
          appointmentsCents: 5000,
        },
      ],
    });

    expect(getBars().map(({ name }) => name)).toEqual([
      'Citas reservadas',
      'Esencias Florales',
      'Geometría Sagrada',
      'Velas',
      'Sin categoría',
    ]);
    expect(screen.getByTestId('label')).toHaveTextContent('mar 26');
  });

  test('keeps the color of a category when others have no income', () => {
    const point = {
      date: '2026-03-31',
      uncategorizedCents: 0,
      appointmentsCents: 0,
    };
    renderChart({
      granularity: 'day',
      points: [{ ...point, categoryCents: { essences: 1000, candles: 300 } }],
    });
    const [, candlesNextToEssences] = getBars();
    expect(screen.getByTestId('label')).toHaveTextContent('31 mar');
    cleanup();

    renderChart({
      granularity: 'day',
      points: [{ ...point, categoryCents: { candles: 300 } }],
    });

    expect(getBars()).toEqual([candlesNextToEssences]);
  });

  test('shows a message when the period has no income', () => {
    renderChart({
      granularity: 'month',
      points: [
        {
          date: '2026-03',
          categoryCents: {},
          uncategorizedCents: 0,
          appointmentsCents: 0,
        },
      ],
    });

    expect(
      screen.getByText('No hay ingresos en este período'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('bar-chart')).not.toBeInTheDocument();
  });
});
