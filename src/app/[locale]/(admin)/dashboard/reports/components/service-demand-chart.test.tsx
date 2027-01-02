import { cleanup, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { MonthlyServiceDemand } from '@/features/dashboard/types';
import messages from '@/messages/es.json';

import { ServiceDemandChart } from './service-demand-chart';

interface MockBarChartProps {
  data: { month: string; fill: string; highestValue?: number }[];
  children: React.ReactNode;
}

vi.mock('recharts', () => ({
  BarChart: ({ data, children }: MockBarChartProps) => (
    <div>
      {data.map(({ month, fill, highestValue }) => (
        <span key={month} data-testid={month} data-fill={fill}>
          {highestValue}
        </span>
      ))}
      {children}
    </div>
  ),
  Bar: () => null,
  LabelList: () => null,
  Legend: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: ({ allowDecimals }: { allowDecimals: boolean }) => (
    <span data-testid="y-axis" data-decimals={allowDecimals} />
  ),
}));

const renderChart = (data: MonthlyServiceDemand[]) =>
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <ServiceDemandChart data={data} />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
});

describe('ServiceDemandChart', () => {
  test('names and highlights the month with the highest demand', () => {
    renderChart([
      { month: '2026-02', appointments: 5 },
      { month: '2026-03', appointments: 9 },
      { month: '2026-04', appointments: 0 },
    ]);

    expect(
      screen.getByText('Mes con mayor demanda: marzo de 2026, con 9 citas'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('2026-03')).toHaveTextContent('9');
    expect(screen.getByTestId('2026-02')).toBeEmptyDOMElement();
    expect(screen.getByTestId('2026-03').dataset.fill).not.toBe(
      screen.getByTestId('2026-02').dataset.fill,
    );
    expect(screen.getByTestId('y-axis').dataset.decimals).toBe('false');
  });

  test('names every month that shares the highest demand', () => {
    renderChart([
      { month: '2026-02', appointments: 1 },
      { month: '2026-03', appointments: 1 },
      { month: '2026-04', appointments: 0 },
    ]);

    expect(
      screen.getByText(
        'Meses con mayor demanda: febrero de 2026 y marzo de 2026, cada uno con 1 cita',
      ),
    ).toBeInTheDocument();
  });

  test('offers the same numbers as an accessible table', () => {
    renderChart([
      { month: '2026-02', appointments: 5 },
      { month: '2026-03', appointments: 9 },
    ]);

    expect(
      screen.getByRole('img', { name: 'Citas reservadas por mes' }),
    ).toBeInTheDocument();
    const table = screen.getByRole('table', {
      name: 'Citas reservadas por mes',
    });
    expect(
      within(table).getByRole('row', { name: 'febrero de 2026 5' }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole('row', { name: 'marzo de 2026 9' }),
    ).toBeInTheDocument();
  });

  test('shows a message when there are no appointments', () => {
    renderChart([{ month: '2026-02', appointments: 0 }]);

    expect(
      screen.getByText('No hay citas reservadas en los últimos 12 meses'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
