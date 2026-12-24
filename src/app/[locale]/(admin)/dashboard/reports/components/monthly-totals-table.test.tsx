import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test } from 'vitest';

import messages from '@/messages/en.json';

import { MonthlyTotalsTable } from './monthly-totals-table';

afterEach(() => {
  cleanup();
});

test('MonthlyTotalsTable shows the income, tax and total of each month', () => {
  render(
    <NextIntlClientProvider locale="en" messages={messages}>
      <MonthlyTotalsTable
        rows={[
          {
            month: '2026-01',
            subtotalCents: 10_000,
            taxCents: 600,
            totalCents: 10_600,
            appointmentsCents: 5000,
          },
        ]}
      />
    </NextIntlClientProvider>,
  );

  expect(
    screen.getByRole('row', {
      name: 'January 2026 $100.00 $6.00 $106.00 $50.00',
    }),
  ).toBeInTheDocument();
});
