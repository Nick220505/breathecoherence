import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test } from 'vitest';

import es from '@/messages/es.json';

import { OrderReturnNotes } from './order-return-notes';

afterEach(cleanup);

const renderNotes = (
  order: React.ComponentProps<typeof OrderReturnNotes>['order'],
) =>
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <OrderReturnNotes order={order} />
    </NextIntlClientProvider>,
  );

describe('OrderReturnNotes', () => {
  test('counts the returned units and the units to exchange', () => {
    renderNotes({
      returnedUnits: 1,
      exchangedUnits: 2,
      hasOpenReturnRequest: false,
    });

    expect(screen.getByText('1 unidad devuelta')).toBeInTheDocument();
    expect(screen.getByText('Cambio aprobado: 2 unidades')).toBeInTheDocument();
    expect(screen.queryByText('Solicitud por revisar')).not.toBeInTheDocument();
  });

  test('points out a request that waits for review', () => {
    renderNotes({
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: true,
    });

    expect(screen.getByText('Solicitud por revisar')).toBeInTheDocument();
    expect(screen.queryByText(/unidad/)).not.toBeInTheDocument();
  });
});
