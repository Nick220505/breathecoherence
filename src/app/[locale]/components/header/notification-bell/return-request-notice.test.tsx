import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { ReturnRequestNotification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { ReturnRequestNotice } from './return-request-notice';

const { mockRouter } = vi.hoisted(() => ({ mockRouter: { refresh: vi.fn() } }));

vi.mock('sonner', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => mockRouter,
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

const notification: ReturnRequestNotification = {
  id: 'return-1',
  type: 'RETURN_REQUEST',
  orderId: '3f2a91bc-0000-4000-8000-000000000000',
  requestType: 'RETURN',
  items: [
    { productName: 'Olive', essenceNames: null, base: 'water', quantity: 2 },
  ],
  status: 'REQUESTED',
  reason: 'It arrived broken',
  refundCents: 2_550,
  createdAt: '2026-12-12T12:00:00.000Z',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};

const onNavigate = vi.fn();
const onResolve = vi.fn();
const onRefresh = vi.fn();
const fetchMock = vi.fn<typeof fetch>();

const renderNotice = (
  changes: Partial<ReturnRequestNotification> = {},
  isStaff = true,
) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ReturnRequestNotice
        notification={{ ...notification, ...changes }}
        isStaff={isStaff}
        onNavigate={onNavigate}
        onResolve={onResolve}
      />
    </NextIntlClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  window.addEventListener('notifications:refresh', onRefresh);
});

afterEach(() => {
  cleanup();
  window.removeEventListener('notifications:refresh', onRefresh);
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('ReturnRequestNotice for staff', () => {
  test('shows who asks, the units, the reason and what approving does', () => {
    renderNotice();

    expect(
      screen.getByText(
        'Casey Customer requested a return of products from order #3f2a91bc.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent(
      /2 ×\s*Olive\s*Base: Water/,
    );
    expect(screen.getByText('Reason: It arrived broken')).toBeInTheDocument();
    expect(
      screen.getByText(/the customer gets \$25\.50 back/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  test('names the customer by email and explains an exchange', () => {
    renderNotice({
      requestType: 'EXCHANGE',
      customerName: null,
      refundCents: null,
    });

    expect(
      screen.getByText(
        'casey@example.com requested an exchange of products from order #3f2a91bc.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/the inventory does not change/),
    ).toBeInTheDocument();
  });

  test('offers the order instead of the decision once it is reviewed', async () => {
    const user = userEvent.setup();
    renderNotice({ status: 'APPROVED' });

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'View order' });
    expect(link).toHaveAttribute(
      'href',
      `/account/orders/${notification.orderId}`,
    );

    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });

  test('blocks both decisions while one is being saved', async () => {
    const user = userEvent.setup();
    const { promise, resolve } = Promise.withResolvers<Response>();
    fetchMock.mockReturnValue(promise);
    renderNotice();

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    expect(screen.getByRole('button', { name: 'Processing' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decline' })).toBeDisabled();

    resolve(Response.json({ refund: null }));
    expect(
      await screen.findByRole('button', { name: 'Approve' }),
    ).toBeEnabled();
  });

  test('saves a rejection and refreshes the page and the notifications', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(Response.json({ refund: null }));
    renderNotice();

    await user.click(screen.getByRole('button', { name: 'Decline' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        'Request declined.',
      ),
    );
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/api/return-requests/return-1',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'REJECTED' }),
      },
    );
    expect(onResolve).toHaveBeenCalledExactlyOnceWith('return-1');
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(mockRouter.refresh).toHaveBeenCalledOnce();
  });

  test.each([
    {
      name: 'nothing to give back',
      refund: null,
      kind: 'success',
      text: 'Return approved. The units are back in the inventory.',
    },
    {
      name: 'a refund that was sent',
      refund: { provider: 'STRIPE', status: 'PENDING', isSent: true },
      kind: 'success',
      text: 'Return approved. $25.50 is on its way back to the customer.',
    },
    {
      name: 'a refund to give by hand',
      refund: { provider: null, status: 'PENDING', isSent: false },
      kind: 'info',
      text: 'Return approved. Give $25.50 back to the customer by hand and mark it in the order details.',
    },
    {
      name: 'a refund that failed',
      refund: { provider: 'PAYPAL', status: 'FAILED', isSent: true },
      kind: 'warning',
      text: 'Return approved, but the refund of $25.50 did not go through. Try again from the order details.',
    },
    {
      name: 'a refund that could not be sent',
      refund: { provider: 'PAYPAL', status: 'PENDING', isSent: false },
      kind: 'warning',
      text: 'Return approved, but the refund of $25.50 did not go through. Try again from the order details.',
    },
  ] as const)(
    'reports $name after approving',
    async ({ refund, kind, text }) => {
      const user = userEvent.setup();
      fetchMock.mockResolvedValue(
        Response.json({ refund: refund && { ...refund, amountCents: 2_550 } }),
      );
      renderNotice();

      await user.click(screen.getByRole('button', { name: 'Approve' }));

      await waitFor(() =>
        expect(toast[kind]).toHaveBeenCalledExactlyOnceWith(text),
      );
    },
  );

  test('reports an approved exchange', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(Response.json({ refund: null }));
    renderNotice({ requestType: 'EXCHANGE', refundCents: null });

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        'Exchange approved. The inventory did not change.',
      ),
    );
  });

  test('refreshes the list when someone else already reviewed the request', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(new Response(null, { status: 409 }));
    renderNotice();

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        'Someone else already reviewed this request. We updated the list.',
      ),
    );
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(mockRouter.refresh).toHaveBeenCalledOnce();
    expect(onResolve).not.toHaveBeenCalled();
  });

  test.each([
    [
      'the server fails',
      () => Promise.resolve(new Response(null, { status: 500 })),
    ],
    ['there is no connection', () => Promise.reject(new Error('offline'))],
  ])('keeps the request open when %s', async (_name, answer) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    fetchMock.mockImplementation(answer);
    renderNotice();

    await user.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(
        'Could not update notifications. Please try again.',
      ),
    );
    expect(onResolve).not.toHaveBeenCalled();
    expect(
      await screen.findByRole('button', { name: 'Approve' }),
    ).toBeEnabled();
  });
});

describe('ReturnRequestNotice for customers', () => {
  test.each([
    [
      'RETURN',
      'REQUESTED',
      'Return request for order #3f2a91bc: Waiting for review',
    ],
    ['RETURN', 'APPROVED', 'Return request for order #3f2a91bc: Approved'],
    ['EXCHANGE', 'REJECTED', 'Exchange request for order #3f2a91bc: Declined'],
  ] as const)(
    'shows the state of a request (%s, %s) without the decision',
    (requestType, status, text) => {
      renderNotice({ requestType, status }, false);

      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByText(/^Reason/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'View order' }),
      ).toBeInTheDocument();
    },
  );
});
