import '@testing-library/jest-dom/vitest';
import { describe, expect, test, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

import { UpdateOrderStatusDialog } from './update-order-status-dialog';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
  },
}));

global.fetch = vi.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ id: 'order-1' }),
  }),
) as never;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('UpdateOrderStatusDialog', () => {
  const mockOrder = {
    id: 'order-1',
    status: 'PENDING' as const,
    total: 100,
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
