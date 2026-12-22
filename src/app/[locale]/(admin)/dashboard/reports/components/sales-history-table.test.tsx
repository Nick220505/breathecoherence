import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { SalesHistoryRow } from '@/features/dashboard/types';

import { SalesHistoryTable } from './sales-history-table';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () => (key: string) => key,
}));

afterEach(() => {
  cleanup();
});

describe('SalesHistoryTable', () => {
  const rows: SalesHistoryRow[] = [
    {
      id: 'order-1',
      date: '2026-12-12',
      customerEmail: 'customer@example.com',
      description: 'Flower essence',
      quantity: 2,
      category: 'essences',
      subtotalCents: 2_500,
      taxCents: 150,
      totalCents: 2_650,
    },
    {
      id: 'appointments-2026-12-13',
      date: '2026-12-13',
      customerEmail: null,
      description: '',
      quantity: 3,
      category: 'therapeuticAppointments',
      subtotalCents: 15_000,
      taxCents: 0,
      totalCents: 15_000,
    },
  ];

  test('renders sales, categories, tax and appointment counts', () => {
    render(<SalesHistoryTable rows={rows} />);

    expect(screen.getByText('Flower essence')).toBeInTheDocument();
    expect(screen.getByText('customer@example.com')).toBeInTheDocument();
    expect(screen.getByText('essences')).toBeInTheDocument();
    expect(screen.getByText('appointments')).toBeInTheDocument();
    expect(screen.getByText('appointmentCount')).toBeInTheDocument();
    expect(screen.getByText('$25.00')).toBeInTheDocument();
    expect(screen.getByText('$1.50')).toBeInTheDocument();
    expect(screen.getByText('$26.50')).toBeInTheDocument();
  });

  test('renders an empty table when there are no sales', () => {
    render(<SalesHistoryTable rows={[]} />);

    expect(screen.getByText('date')).toBeInTheDocument();
    expect(screen.queryByText('Flower essence')).not.toBeInTheDocument();
  });
});
