import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { UnfulfilledPaymentNotification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { UnfulfilledPaymentNotice } from './unfulfilled-payment-notice';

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

const notification: UnfulfilledPaymentNotification = {
  id: 'payment-1',
  type: 'UNFULFILLED_PAYMENT',
  orderId: '3f2a91bc-0000-4000-8000-000000000000',
  createdAt: '2026-12-12T12:00:00.000Z',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};

const onNavigate = vi.fn();

const renderNotice = (changes: Partial<UnfulfilledPaymentNotification> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <UnfulfilledPaymentNotice
        notification={{ ...notification, ...changes }}
        onNavigate={onNavigate}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('UnfulfilledPaymentNotice', () => {
  test('says who paid for an order that cannot be delivered', () => {
    renderNotice();

    expect(
      screen.getByText(
        'We received the payment for order #3f2a91bc from Casey Customer, but there is not enough stock.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Dec 12, 2026/)).toBeInTheDocument();
  });

  test('names the customer by email when there is no name', () => {
    renderNotice({ customerName: null });

    expect(screen.getByText(/from casey@example\.com,/)).toBeInTheDocument();
  });

  test('leads to the orders of the dashboard and closes the panel', async () => {
    const user = userEvent.setup();
    renderNotice();

    const link = screen.getByRole('link', { name: 'View orders' });
    expect(link).toHaveAttribute('href', '/dashboard/orders');

    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});
