import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi, afterEach } from 'vitest';

import type { OrderWithUser } from '@/features/orders/types';
import { getFirst } from '@/lib/get-first';

import { OrderTable } from './order-table';

class ResizeObserverMock {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = ResizeObserverMock;

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'en',
}));

vi.mock('./update-order-status-dialog', () => ({
  UpdateOrderStatusDialog: ({
    open,
    onOpenChange,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) => (
    <div data-testid="update-order-status-dialog">
      <div>Dialog open: {open.toString()}</div>
      <button onClick={() => onOpenChange(false)}>Close</button>
    </div>
  ),
}));

vi.mock('./order-details-dialog', () => ({
  OrderDetailsDialog: ({ orderId }: { orderId: string }) => (
    <div data-testid="order-details-dialog">{orderId}</div>
  ),
}));

afterEach(() => {
  cleanup();
});

describe('OrderTable', () => {
  const mockOrders: OrderWithUser[] = [
    {
      id: '1',
      user: 'test@example.com',
      totalCents: 10_000,
      status: 'PAID',
      paymentMethod: 'CARD',
      itemCount: 2,
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: false,
      paidWithoutStockAt: null,
      createdAt: new Date('2024-01-01'),
    },
    {
      id: '2',
      user: 'guest',
      totalCents: 5_000,
      status: 'PENDING',
      paymentMethod: 'PHYSICAL',
      itemCount: 1,
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: false,
      paidWithoutStockAt: null,
      createdAt: new Date('2024-01-02'),
    },
  ];

  test('renders table with orders', () => {
    render(<OrderTable orders={mockOrders} />);

    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(screen.getByText('guest')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(screen.getByText('$100.00')).toBeInTheDocument();
    expect(screen.getByText('$50.00')).toBeInTheDocument();
  });

  test('renders guest label for orders without a user', () => {
    const guestOrder: OrderWithUser = {
      id: '3',
      user: null,
      totalCents: 7_500,
      status: 'PENDING',
      paymentMethod: null,
      itemCount: 1,
      returnedUnits: 0,
      exchangedUnits: 0,
      hasOpenReturnRequest: false,
      paidWithoutStockAt: null,
      createdAt: new Date('2024-01-03'),
    };

    render(<OrderTable orders={[guestOrder]} />);

    expect(screen.getByText('guest')).toBeInTheDocument();
  });

  test('shows how each order is paid', () => {
    render(
      <OrderTable
        orders={[
          ...mockOrders,
          { ...getFirst(mockOrders), id: '3', paymentMethod: null },
        ]}
      />,
    );

    expect(screen.getByText('method.card')).toBeInTheDocument();
    expect(screen.getByText('method.physical')).toBeInTheDocument();
    expect(screen.getByText('notRecorded')).toBeInTheDocument();
  });

  test('opens the details of an order', async () => {
    const user = userEvent.setup();
    render(<OrderTable orders={mockOrders} />);

    await user.click(
      getFirst(
        screen.getAllByRole('button', { name: 'detailsTooltip' }).slice(1),
      ),
    );

    expect(screen.getByTestId('order-details-dialog')).toHaveTextContent('2');
  });

  test.each(['PENDING', 'PAID'] as const)(
    'lets staff update a %s order',
    (status) => {
      render(<OrderTable orders={[{ ...getFirst(mockOrders), status }]} />);

      expect(screen.getByRole('button', { name: 'editTooltip' })).toBeEnabled();
    },
  );

  test.each(['SHIPPED', 'RETURNED', 'CANCELLED'] as const)(
    'disables the update of a %s order',
    (status) => {
      render(<OrderTable orders={[{ ...getFirst(mockOrders), status }]} />);

      expect(
        screen.getByRole('button', { name: 'editTooltip' }),
      ).toBeDisabled();
    },
  );

  test('says that there are no orders', () => {
    render(<OrderTable orders={[]} />);

    expect(screen.getByText('empty')).toBeInTheDocument();
  });

  test('points out the payments without stock and the unfinished ones', () => {
    render(
      <OrderTable
        orders={[
          { ...getFirst(mockOrders), status: 'PENDING' },
          {
            ...getFirst(mockOrders),
            id: '2',
            status: 'PENDING',
            paidWithoutStockAt: new Date('2024-01-01'),
          },
        ]}
      />,
    );

    expect(screen.getByText('paymentIncomplete')).toBeInTheDocument();
    expect(screen.getByText('paidWithoutStock')).toBeInTheDocument();
  });
});
