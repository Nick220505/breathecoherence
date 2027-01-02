import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { LowStockNotification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { LowStockNotice } from './low-stock-notice';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    onClick,
  }: {
    href: string;
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  ),
}));

const notification: LowStockNotification = {
  id: 'low-stock-1',
  type: 'LOW_STOCK',
  productId: 'olive',
  productName: 'Olive',
  stock: 2,
  minStock: 5,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const onNavigate = vi.fn();
const onDismiss = vi.fn();

const renderNotice = () =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LowStockNotice
        notification={notification}
        onNavigate={onNavigate}
        onDismiss={onDismiss}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('LowStockNotice', () => {
  test('says which product is low, how much is left and since when', () => {
    renderNotice();

    expect(
      screen.getByText('Olive has reached the minimum stock level.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^Available stock: 2 · Minimum: 5 · Dec 12, 2026/),
    ).toBeInTheDocument();
  });

  test('leads to the products and closes the panel', async () => {
    const user = userEvent.setup();
    renderNotice();

    const link = screen.getByRole('link', { name: 'View products' });
    expect(link).toHaveAttribute('href', '/dashboard/products');

    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  test('marks the alert as resolved', async () => {
    const user = userEvent.setup();
    renderNotice();

    await user.click(
      screen.getByRole('button', { name: 'Mark inventory alert as resolved' }),
    );

    expect(onDismiss).toHaveBeenCalledExactlyOnceWith(notification);
  });
});
