import { cleanup, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, expect, test } from 'vitest';

import type { RefundStatus } from '@/features/refunds/schema';
import es from '@/messages/es.json';

import { OrderRefunds } from './order-refunds';

afterEach(cleanup);

test.each<{ status: RefundStatus; text: string }>([
  {
    status: 'SUCCEEDED',
    text: 'Reembolso enviado. Tu banco puede tardar unos días en mostrarlo.',
  },
  { status: 'PENDING', text: 'Estamos procesando este reembolso.' },
  { status: 'FAILED', text: 'Estamos procesando este reembolso.' },
])('tells the customer about a $status refund', ({ status, text }) => {
  render(
    <NextIntlClientProvider locale="es" messages={es}>
      <OrderRefunds
        refunds={[
          {
            id: 'refund-1',
            orderId: 'order-1',
            amountCents: 2650,
            status,
            failureReason: null,
            createdAt: new Date('2026-01-03T12:00:00Z'),
            provider: 'STRIPE',
            isSent: true,
          },
        ]}
      />
    </NextIntlClientProvider>,
  );

  expect(screen.getByText(text)).toBeInTheDocument();
});
