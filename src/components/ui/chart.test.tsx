import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import {
  ChartContainer,
  ChartLegendContent,
  ChartTooltipContent,
} from './chart';

vi.mock('next-intl', () => ({ useLocale: () => 'en' }));

afterEach(cleanup);

const item = {
  graphicalItemId: 'bar',
  payload: { monthName: 'March 2026', status: 'PAID' },
};

describe('ChartTooltipContent', () => {
  test('names each series and formats its value for the language', () => {
    render(
      <ChartContainer config={{ orders: { label: 'Orders' } }}>
        <ChartTooltipContent
          active
          label="Mar"
          payload={[
            { ...item, dataKey: 'orders', value: 1200 },
            { ...item, dataKey: 'other', name: 'Candles', value: 3 },
          ]}
        />
      </ChartContainer>,
    );

    expect(screen.getByText('Mar')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
    expect(screen.getByText('1,200')).toBeInTheDocument();
    expect(screen.getByText('Candles')).toBeInTheDocument();
  });

  test('takes the title, the name and the value from the point', () => {
    render(
      <ChartContainer config={{ PAID: { label: 'Paid' } }}>
        <ChartTooltipContent
          active
          label="Mar"
          labelKey="monthName"
          nameKey="status"
          valueFormatter={({ value }) => `${value} orders`}
          payload={[{ ...item, dataKey: 'count', value: 4 }]}
        />
      </ChartContainer>,
    );

    expect(screen.getByText('March 2026')).toBeInTheDocument();
    expect(screen.queryByText('Mar')).not.toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('4 orders')).toBeInTheDocument();
  });

  test.each([
    { active: false, payload: [{ ...item, value: 4 }] },
    { active: true, payload: [] },
  ])('shows nothing without an active point', (props) => {
    const { container } = render(<ChartTooltipContent {...props} />);

    expect(container).toBeEmptyDOMElement();
  });
});

test('ChartContainer offers the color of each series to the chart', () => {
  render(
    <ChartContainer
      data-testid="chart"
      config={{ orders: { label: 'Orders', color: 'var(--primary)' } }}
    />,
  );

  expect(
    screen.getByTestId('chart').style.getPropertyValue('--color-orders'),
  ).toBe('var(--primary)');
});

test('ChartLegendContent lists the series', () => {
  render(
    <ChartLegendContent
      payload={[
        { value: 'Candles', color: 'red' },
        { value: 'Essences', color: 'blue' },
      ]}
    />,
  );

  expect(
    screen.getAllByRole('listitem').map(({ textContent }) => textContent),
  ).toEqual(['Candles', 'Essences']);
});
