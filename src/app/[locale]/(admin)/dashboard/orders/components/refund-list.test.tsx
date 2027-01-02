import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { OrderRefund } from '@/features/refunds/types';
import en from '@/messages/en.json';

import { RefundList } from './refund-list';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));

const mockFetch = vi.fn();

const refund: OrderRefund = {
  id: 'refund-1',
  orderId: 'order-1',
  amountCents: 2650,
  status: 'FAILED',
  failureReason: 'Your account has insufficient funds.',
  createdAt: new Date('2026-01-03T12:00:00Z'),
  provider: 'STRIPE',
  isSent: false,
};

const renderRefund = (overrides: Partial<OrderRefund> = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <RefundList refunds={[{ ...refund, ...overrides }]} />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', mockFetch);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('RefundList', () => {
  test('shows why a refund failed and sends it again', async () => {
    const onRefresh = vi.fn();
    window.addEventListener('notifications:refresh', onRefresh, { once: true });
    mockFetch.mockResolvedValue(
      Response.json({
        ...refund,
        status: 'SUCCEEDED',
        failureReason: null,
        isSent: true,
      }),
    );
    const user = userEvent.setup();
    renderRefund();
    expect(screen.getByText('$26.50')).toBeInTheDocument();
    expect(screen.getByText('Stripe rejected the refund')).toBeInTheDocument();
    expect(
      screen.getByText('Reason: Your account has insufficient funds.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByText('Refunded through Stripe'),
    ).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/refunds/refund-1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ action: 'RETRY' }),
      }),
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledWith('The refund is complete.');
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  test('says so when the provider rejects it again', async () => {
    mockFetch.mockResolvedValue(Response.json(refund));
    const user = userEvent.setup();
    renderRefund();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() =>
      expect(toast.warning).toHaveBeenCalledWith('Stripe rejected the refund'),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled(),
    );
  });

  test('asks to give the money back by hand when there is no online payment', async () => {
    mockFetch.mockResolvedValue(
      Response.json({ ...refund, provider: null, status: 'SUCCEEDED' }),
    );
    const user = userEvent.setup();
    renderRefund({ provider: null, status: 'PENDING', failureReason: null });
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'I gave the money back' }),
    );

    expect(await screen.findByText('Refunded by hand')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith(
      '/api/refunds/refund-1',
      expect.objectContaining({
        body: JSON.stringify({ action: 'MARK_AS_REFUNDED' }),
      }),
    );
  });

  test.each([
    {
      state: 'being processed',
      overrides: { status: 'PENDING', isSent: true },
      text: 'PayPal is processing the refund',
      button: 'Check status',
    },
    {
      state: 'without an answer',
      overrides: { status: 'PENDING', isSent: false },
      text: 'PayPal has not confirmed the refund yet',
      button: 'Try again',
    },
  ] as const)(
    'offers one safe action for a refund $state',
    ({ overrides, text, button }) => {
      renderRefund({ provider: 'PAYPAL', failureReason: null, ...overrides });

      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.getAllByRole('button')).toHaveLength(1);
      expect(screen.getByRole('button', { name: button })).toBeEnabled();
    },
  );

  test('explains that somebody else changed the refund first', async () => {
    mockFetch.mockResolvedValue(
      Response.json(
        { error: 'x', errorCode: 'RefundActionNotAllowedError' },
        { status: 409 },
      ),
    );
    const user = userEvent.setup();
    renderRefund();

    await user.click(
      screen.getByRole('button', { name: 'I gave the money back' }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'This refund changed in the meantime. Close the order details and open them again.',
      ),
    );
  });
});
