import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import type { SalesHistoryRow } from '@/features/dashboard/types';
import messages from '@/messages/es.json';

import { SalesHistoryTable } from './sales-history-table';

const buildRow = (row: Partial<SalesHistoryRow>): SalesHistoryRow => ({
  id: 'line-1',
  type: 'PRODUCT',
  date: '2026-12-12',
  customerEmail: 'customer@example.com',
  description: 'Esencia de Olivo',
  customBlendEssenceNames: null,
  quantity: 2,
  categoryId: 'candles',
  categoryName: 'Velas',
  subtotalCents: 2500,
  taxCents: 150,
  totalCents: 2650,
  ...row,
});

const renderTable = (rows: SalesHistoryRow[]) =>
  render(
    <NextIntlClientProvider locale="es" messages={messages}>
      <SalesHistoryTable rows={rows} />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
});

describe('SalesHistoryTable', () => {
  test('shows each sale with its category and amounts', () => {
    renderTable([buildRow({})]);

    const row = screen.getByRole('row', { name: /Esencia de Olivo/ });
    expect(row).toHaveTextContent('12 dic 2026');
    expect(row).toHaveTextContent('2 × Esencia de Olivo');
    expect(row).toHaveTextContent('customer@example.com');
    expect(row).toHaveTextContent('Velas');
    expect(row).toHaveTextContent(/25,00.*1,50.*26,50/);
  });

  test('names custom blends in the panel language', () => {
    renderTable([
      buildRow({
        description: 'Custom Blend (Olive, Rose)',
        customBlendEssenceNames: ['Olivo', 'Rosa'],
        quantity: 1,
      }),
    ]);

    expect(
      screen.getByText('1 × Mezcla Personalizada (Olivo, Rosa)'),
    ).toBeInTheDocument();
  });

  test('labels appointments as booked and products without a category', () => {
    renderTable([
      buildRow({
        id: 'appointments-2026-12-13',
        type: 'APPOINTMENTS',
        quantity: 3,
        categoryName: null,
      }),
      buildRow({ categoryName: null }),
    ]);

    expect(
      screen.getByRole('row', { name: /3 citas terapéuticas/ }),
    ).toHaveTextContent('Citas reservadas');
    expect(
      screen.getByRole('row', { name: /Esencia de Olivo/ }),
    ).toHaveTextContent('Sin categoría');
  });

  test('shows a message when the period has no sales', () => {
    renderTable([]);

    expect(
      screen.getByText('No hay ventas en este período'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
