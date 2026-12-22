import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { OrderDelivery } from '@/features/orders/types';

import { DeliveryDetailsDialog } from './delivery-details-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const mockFetch = vi.fn();

const delivery: OrderDelivery = {
  id: 'order-1',
  paymentMethod: 'PHYSICAL',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
  shippingAddress: '1 Main Street',
  shippingCity: 'Miami',
  shippingState: 'FL',
  shippingZipCode: '33101',
  notes: 'Ring twice',
};

const renderDialog = (orderDelivery: OrderDelivery) => {
  mockFetch.mockResolvedValue(Response.json(orderDelivery));
  render(
    <DeliveryDetailsDialog orderId="order-1" open onOpenChange={vi.fn()} />,
  );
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

describe('DeliveryDetailsDialog', () => {
  test('shows where and how to deliver the order', async () => {
    renderDialog(delivery);

    expect(await screen.findByText('Casey Customer')).toBeInTheDocument();
    expect(screen.getByText('casey@example.com')).toBeInTheDocument();
    expect(screen.getByText('1 Main Street')).toBeInTheDocument();
    expect(screen.getByText('Miami, FL 33101')).toBeInTheDocument();
    expect(screen.getByText('Ring twice')).toBeInTheDocument();
    expect(screen.getByText('method.physical')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/orders/order-1/shipping',
      expect.anything(),
    );
  });

  test('says when the customer left no notes', async () => {
    renderDialog({ ...delivery, notes: null });

    expect(await screen.findByText('noNotes')).toBeInTheDocument();
  });

  test('explains that older orders have no delivery details', async () => {
    renderDialog({
      id: 'order-1',
      paymentMethod: null,
      customerName: null,
      customerEmail: null,
      shippingAddress: null,
      shippingCity: null,
      shippingState: null,
      shippingZipCode: null,
      notes: null,
    });

    expect(await screen.findAllByText('notRecorded')).toHaveLength(2);
    expect(screen.queryByText('address')).not.toBeInTheDocument();
  });

  test('shows an error when the details cannot be loaded', async () => {
    mockFetch.mockResolvedValue(
      Response.json({ error: 'Failed' }, { status: 500 }),
    );
    render(
      <DeliveryDetailsDialog orderId="order-1" open onOpenChange={vi.fn()} />,
    );

    expect(await screen.findByText('error')).toBeInTheDocument();
  });
});
