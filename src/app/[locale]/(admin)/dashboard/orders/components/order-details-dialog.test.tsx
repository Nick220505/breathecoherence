import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { LocalizedOrder } from '@/features/orders/types';
import type { OrderRefund } from '@/features/refunds/types';
import type { LocalizedReturnRequest } from '@/features/returns/types';

import { OrderDetailsDialog } from './order-details-dialog';

vi.mock('next-intl', () => ({
  useLocale: () => 'es',
  useTranslations: () =>
    Object.assign(
      (key: string, values?: Record<string, string>) =>
        values ? `${key}:${Object.values(values).join(',')}` : key,
      { has: () => true },
    ),
}));

const mockFetch = vi.fn();

type OrderDetails = Pick<
  LocalizedOrder,
  | 'id'
  | 'status'
  | 'reservedUntil'
  | 'paymentMethod'
  | 'customerName'
  | 'customerEmail'
  | 'shippingAddress'
  | 'shippingCity'
  | 'shippingState'
  | 'shippingZipCode'
  | 'notes'
> & {
  items: Pick<
    LocalizedOrder['items'][number],
    'id' | 'productName' | 'essenceNames' | 'base' | 'quantity'
  >[];
  returnRequests: LocalizedReturnRequest[];
  refunds: OrderRefund[];
};

const order: OrderDetails = {
  id: 'order-1',
  status: 'PAID',
  reservedUntil: null,
  paymentMethod: 'PHYSICAL',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
  shippingAddress: '1 Main Street',
  shippingCity: 'Miami',
  shippingState: 'FL',
  shippingZipCode: '33101',
  notes: 'Ring twice',
  returnRequests: [],
  refunds: [],
  items: [
    {
      id: 'item-1',
      productName: 'Olivo',
      essenceNames: null,
      base: 'brandy',
      quantity: 2,
    },
    {
      id: 'item-2',
      productName: 'Custom Blend (Olive, Aspen)',
      essenceNames: ['Olivo', 'Álamo'],
      base: 'water',
      quantity: 1,
    },
  ],
};

const renderDialog = (details: OrderDetails) => {
  mockFetch.mockResolvedValue(Response.json(details));
  render(<OrderDetailsDialog orderId="order-1" open onOpenChange={vi.fn()} />);
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('OrderDetailsDialog', () => {
  test('shows where and how to deliver the order', async () => {
    renderDialog(order);

    expect(await screen.findByText('Casey Customer')).toBeInTheDocument();
    expect(screen.getByText('casey@example.com')).toBeInTheDocument();
    expect(screen.getByText('1 Main Street')).toBeInTheDocument();
    expect(screen.getByText('Miami, FL 33101')).toBeInTheDocument();
    expect(screen.getByText('Ring twice')).toBeInTheDocument();
    expect(screen.getByText('method.physical')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/orders/order-1?locale=es',
      expect.anything(),
    );
  });

  test('shows until when an unpaid order is held', async () => {
    renderDialog({ ...order, status: 'PENDING', reservedUntil: '2027-01-06' });

    expect(await screen.findByText('reservedUntil')).toBeInTheDocument();
    expect(screen.getByText('6 ene 2027')).toBeInTheDocument();
  });

  test('shows no deadline once the order is paid', async () => {
    renderDialog({ ...order, status: 'PAID', reservedUntil: '2027-01-06' });

    expect(await screen.findByText('Casey Customer')).toBeInTheDocument();
    expect(screen.queryByText('reservedUntil')).not.toBeInTheDocument();
  });

  test('lists the products with their units, base and essences', async () => {
    renderDialog(order);

    const items = await screen.findAllByRole('listitem');
    expect(items[0]).toHaveTextContent('units:2OlivobaseLabel:base.brandy');
    expect(items[1]).toHaveTextContent(
      'units:1customBlend:Olivo, ÁlamobaseLabel:base.water',
    );
  });

  test('lists the returns and exchanges of the order', async () => {
    renderDialog({
      ...order,
      returnRequests: [
        {
          id: 'return-1',
          orderId: 'order-1',
          requesterId: 'user-1',
          reviewedById: 'employee-1',
          reviewedAt: new Date('2026-01-03T12:00:00Z'),
          updatedAt: new Date('2026-01-03T12:00:00Z'),
          createdAt: new Date('2026-01-02T12:00:00Z'),
          type: 'RETURN',
          status: 'APPROVED',
          reason: 'Broken bottle',
          items: [
            {
              productName: 'Olivo',
              essenceNames: null,
              base: 'brandy',
              quantity: 1,
            },
          ],
        },
      ],
    });

    expect(await screen.findByText('Broken bottle')).toBeInTheDocument();
    expect(
      screen.getByText('type.RETURN: status.APPROVED'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')[2]).toHaveTextContent(
      'units:1Olivo',
    );
  });

  test('shows the refunds of the order', async () => {
    renderDialog({
      ...order,
      refunds: [
        {
          id: 'refund-1',
          orderId: 'order-1',
          amountCents: 2650,
          status: 'SUCCEEDED',
          failureReason: null,
          createdAt: new Date('2026-01-03T12:00:00Z'),
          provider: 'STRIPE',
          isSent: true,
        },
      ],
    });

    expect(
      await screen.findByText('refunded:provider.STRIPE'),
    ).toBeInTheDocument();
  });

  test('says when the customer left no notes', async () => {
    renderDialog({ ...order, notes: null });

    expect(await screen.findByText('noNotes')).toBeInTheDocument();
  });

  test('explains that older orders have no delivery details', async () => {
    renderDialog({
      id: 'order-1',
      status: 'PENDING',
      reservedUntil: null,
      paymentMethod: null,
      customerName: null,
      customerEmail: null,
      shippingAddress: null,
      shippingCity: null,
      shippingState: null,
      shippingZipCode: null,
      notes: null,
      items: [],
      returnRequests: [],
      refunds: [],
    });

    expect(await screen.findAllByText('notRecorded')).toHaveLength(2);
    expect(screen.queryByText('address')).not.toBeInTheDocument();
  });

  test('shows an error when the details cannot be loaded', async () => {
    mockFetch.mockResolvedValue(
      Response.json({ error: 'Failed' }, { status: 500 }),
    );
    render(
      <OrderDetailsDialog orderId="order-1" open onOpenChange={vi.fn()} />,
    );

    expect(await screen.findByText('error')).toBeInTheDocument();
  });
});
