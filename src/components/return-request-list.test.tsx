import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test } from 'vitest';

import es from '@/messages/es.json';

import { ReturnRequestList } from './return-request-list';

afterEach(cleanup);

test('shows the type, the state, the units and the reason of a request', () => {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <ReturnRequestList
        requests={[
          {
            id: 'return-1',
            orderId: 'order-1',
            requesterId: 'user-1',
            reviewedById: null,
            reviewedAt: null,
            updatedAt: new Date('2026-01-03T12:00:00Z'),
            type: 'EXCHANGE',
            status: 'APPROVED',
            reason: 'El frasco llegó roto',
            createdAt: new Date('2026-01-02T12:00:00Z'),
            items: [
              {
                productName: 'Olivo',
                essenceNames: null,
                base: 'brandy',
                quantity: 2,
              },
            ],
          },
        ]}
      />
    </NextIntlClientProvider>,
  );

  expect(screen.getByText('Cambio: Aprobada')).toBeInTheDocument();
  expect(screen.getByRole('listitem')).toHaveTextContent(
    '2 ×OlivoBase: Brandy',
  );
  expect(screen.getByText('El frasco llegó roto')).toBeInTheDocument();
});
