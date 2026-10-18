import '@testing-library/jest-dom/vitest';
import { describe, expect, test, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import type { OrderStatus } from '@/features/orders/schema';
import type { OrderWithUser } from '@/features/orders/types';

import { OrderTable } from './order-table';

// Polyfill ResizeObserver for Radix UI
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

afterEach(() => {
  cleanup();
});

describe('OrderTable', () => {
  const mockOrders: Array<{
    id: string;
    user: string;
    total: number;
    status: OrderStatus;
    itemCount: number;
    createdAt: Date;
  }> = [
    {
      id: '1',
      user: 'test@example.com',
      total: 100,
      status: 'PAID',
      itemCount: 2,
      createdAt: new Date('2024-01-01'),
    },
    {
      id: '2',
      user: 'guest',
      total: 50,
      status: 'PENDING',
      itemCount: 1,
      createdAt: new Date('2024-01-02'),
    },
  ];

  test('renders table with orders', () => {
    render(<OrderTable orders={mockOrders} />);

    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(screen.getByText('guest')).toBeInTheDocument();
    expect(screen.getByText('$100.00')).toBeInTheDocument();
    expect(screen.getByText('$50.00')).toBeInTheDocument();
  });

  test('renders guest label for orders without a user', () => {
    const guestOrder: OrderWithUser = {
      id: '3',
      user: null,
      total: 75,
      status: 'PENDING',
      itemCount: 1,
      createdAt: new Date('2024-01-03'),
    };

    render(<OrderTable orders={[guestOrder]} />);

    expect(screen.getByText('guest')).toBeInTheDocument();
  });

  test('disables edit button for returned orders', () => {
    const returnedOrder: {
      id: string;
      user: string;
      total: number;
      status: OrderStatus;
      itemCount: number;
      createdAt: Date;
    } = {
      id: '1',
      user: 'test@example.com',
      total: 100,
      status: 'RETURNED',
      itemCount: 2,
      createdAt: new Date('2024-01-01'),
    };

    render(<OrderTable orders={[returnedOrder]} />);

    const editButton = screen.getByRole('button');
    expect(editButton).toBeDisabled();
  });
});
