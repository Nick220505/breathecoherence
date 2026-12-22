import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, afterEach, vi } from 'vitest';

import type { OrderWithUser } from '@/features/orders/types';

import { UpdateOrderStatusDialog } from './update-order-status-dialog';

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

global.fetch = vi.fn();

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

  test('saves the status, closes the dialog and refreshes the table', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(mockOrder));
    render(
      <UpdateOrderStatusDialog
        order={mockOrder}
        open
        onOpenChange={onOpenChange}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'update' }));

    await waitFor(() => expect(mockRefresh).toHaveBeenCalledTimes(1));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(fetch).toHaveBeenCalledWith(
      '/api/orders/order-1',
      expect.objectContaining({ method: 'PATCH' }),
    );
  });
});
