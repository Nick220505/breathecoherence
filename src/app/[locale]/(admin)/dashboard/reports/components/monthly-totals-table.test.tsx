import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, expect, test, vi } from 'vitest';

import messages from '@/messages/en.json';

import { MonthlyTotalsTable } from './monthly-totals-table';

vi.mock('next-intl/server', () => ({
  getLocale: async () => 'en',
  getTranslations: async (namespace: 'MonthlyTotalsTable') =>
    createTranslator({ locale: 'en', messages, namespace }),
}));

afterEach(() => {
  cleanup();
});

test('MonthlyTotalsTable shows the income, tax and total of each month', async () => {
  render(
    await MonthlyTotalsTable({
      rows: [
        {
          month: '2026-01',
          subtotalCents: 10_000,
          taxCents: 600,
          totalCents: 10_600,
          appointmentsCents: 5000,
        },
      ],
    }),
  );

  expect(
    screen.getByRole('row', {
      name: 'January 2026 $100.00 $6.00 $106.00 $50.00',
    }),
  ).toBeInTheDocument();
});
