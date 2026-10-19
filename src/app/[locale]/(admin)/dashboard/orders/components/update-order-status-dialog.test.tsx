import '@testing-library/jest-dom/vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { describe, expect, test, afterEach, vi } from 'vitest';

import type { OrderWithUser } from '@/features/orders/types';

import { UpdateOrderStatusDialog } from './update-order-status-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('UpdateOrderStatusDialog', () => {
  const mockOrder: OrderWithUser = {
    id: 'order-1',
    status: 'PENDING',
    totalCents: 10_000,
    createdAt: new Date(),
    user: 'user-1',
    itemCount: 1,
  };

  test('renders dialog with title and description', () => {
    render(
      <UpdateOrderStatusDialog order={mockOrder} open onOpenChange={vi.fn()} />,
    );

    expect(screen.getByText('title')).toBeInTheDocument();
    expect(screen.getByText('description')).toBeInTheDocument();
  });

  test('renders status select with options', () => {
    render(
      <UpdateOrderStatusDialog order={mockOrder} open onOpenChange={vi.fn()} />,
    );

    expect(screen.getByText('statusLabel')).toBeInTheDocument();
  });

  test('renders cancel and update buttons', () => {
    render(
      <UpdateOrderStatusDialog order={mockOrder} open onOpenChange={vi.fn()} />,
    );

    expect(screen.getByText('cancel')).toBeInTheDocument();
    expect(screen.getByText('update')).toBeInTheDocument();
  });
});
