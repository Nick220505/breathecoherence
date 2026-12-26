import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { OrderNotification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { OrderNotice } from './order-notice';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    onClick,
  }: {
    href: string | { pathname: string; params: { id: string } };
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : href.pathname.replace('[id]', href.params.id)
      }
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  ),
}));

const notification: OrderNotification = {
  id: 'order-notice-1',
  type: 'ORDER',
  orderId: '3f2a91bc-0000-4000-8000-000000000000',
  status: 'SHIPPED',
  isPaidWithoutStock: false,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const onNavigate = vi.fn();

const renderNotice = (changes: Partial<OrderNotification> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <OrderNotice
        notification={{ ...notification, ...changes }}
        onNavigate={onNavigate}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('OrderNotice', () => {
  test.each([
    ['PENDING', 'Pending'],
    ['PAID', 'Paid'],
    ['SHIPPED', 'Shipped'],
    ['RETURNED', 'Returned'],
    ['CANCELLED', 'Cancelled'],
  ] as const)('shows the short number and the status %s', (status, label) => {
    renderNotice({ status });

    expect(screen.getByText('Order #3f2a91bc')).toBeInTheDocument();
    expect(
      screen.getByText((text) => text.startsWith(`${label} · Dec 12, 2026`)),
    ).toBeInTheDocument();
  });

  test('says when a paid order has no stock instead of showing its status', () => {
    renderNotice({ status: 'PAID', isPaidWithoutStock: true });

    expect(
      screen.getByText(/^Paid, out of stock · Dec 12, 2026/),
    ).toBeInTheDocument();
  });

  test('leads to the order and closes the panel', async () => {
    const user = userEvent.setup();
    renderNotice();

    const link = screen.getByRole('link', { name: 'View order' });
    expect(link).toHaveAttribute(
      'href',
      `/account/orders/${notification.orderId}`,
    );

    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});
