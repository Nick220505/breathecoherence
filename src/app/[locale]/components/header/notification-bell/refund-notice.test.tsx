import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { RefundNotification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { RefundNotice } from './refund-notice';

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

const notification: RefundNotification = {
  id: 'refund-1',
  type: 'REFUND',
  orderId: '3f2a91bc-0000-4000-8000-000000000000',
  amountCents: 2_550,
  provider: null,
  status: 'PENDING',
  createdAt: '2026-12-12T12:00:00.000Z',
};

const onNavigate = vi.fn();

const renderNotice = (changes: Partial<RefundNotification> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <RefundNotice
        notification={{ ...notification, ...changes }}
        onNavigate={onNavigate}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('RefundNotice', () => {
  test('asks to give the money back by hand when no provider took the payment', () => {
    renderNotice();

    expect(
      screen.getByText(
        'Give $25.50 back by hand for order #3f2a91bc, then mark it in the order details.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Dec 12, 2026/)).toBeInTheDocument();
  });

  test('asks to finish a refund that the provider did not complete', () => {
    renderNotice({ provider: 'STRIPE', status: 'FAILED' });

    expect(
      screen.getByText(
        'The refund of $25.50 for order #3f2a91bc is not complete. Open the order details to finish it.',
      ),
    ).toBeInTheDocument();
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
