import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import type { AppointmentNotification } from '@/features/appointments/types';

import { AppointmentNoticeText } from './appointment-notice-text';

import { NotificationBell } from './index';

const { mockUseSession, mockRouter } = vi.hoisted(() => ({
  mockUseSession: vi.fn(),
  mockRouter: { refresh: vi.fn() },
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () =>
    Object.assign(
      (key: string, values?: Record<string, string | number>) =>
        values ? `${key}:${Object.values(values).join(',')}` : key,
      { has: () => true },
    ),
}));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => mockRouter,
  Link: ({
    href,
    children,
  }: {
    href: string | { pathname: string; hash?: string };
    children: string;
  }) => (
    <a
      href={
        typeof href === 'string' ? href : `${href.pathname}#${href.hash ?? ''}`
      }
    >
      {children}
    </a>
  ),
}));

vi.mock('sonner', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
  },
}));

const appointmentNotification: AppointmentNotification = {
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'RESCHEDULED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: '2027-01-04',
  previousHour: 9,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const cancelledNotification: AppointmentNotification = {
  ...appointmentNotification,
  id: 'appointment-event-2',
  event: 'CANCELLED',
  counterpartyName: 'Casey Customer',
  priceCents: null,
};

const signInAsTherapist = () =>
  mockUseSession.mockReturnValue({
    data: { user: { id: 'therapist-1', role: 'THERAPIST' } },
  });

const returnNotification = {
  id: 'return-1',
  type: 'RETURN_REQUEST',
  orderId: 'order-1',
  requestType: 'RETURN',
  items: [
    { productName: 'Olive', essenceNames: null, base: 'water', quantity: 2 },
  ],
  status: 'REQUESTED',
  reason: 'It arrived broken',
  createdAt: '2026-12-12T12:00:00.000Z',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};

const signInAsStaff = () =>
  mockUseSession.mockReturnValue({
    data: { user: { id: 'employee-1', role: 'EMPLOYEE' } },
  });

beforeEach(() => {
  vi.clearAllMocks();
  mockUseSession.mockReturnValue({
    data: { user: { id: 'customer-1', role: 'USER' } },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json([appointmentNotification])),
  );
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  mockRouter.refresh.mockClear();
  vi.unstubAllGlobals();
});

describe('NotificationBell', () => {
  test('shows appointment reschedule notifications in the panel', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications?locale=en-US'),
    );
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(
      await screen.findByText('appointmentEvent.rescheduled:Alex Therapist'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('appointmentRescheduledFrom:Jan 4, 2027,09:00'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'viewAppointments' }),
    ).toHaveAttribute('href', '/account#appointments');
  });

  test('shows a badge and panel entry for an upcoming appointment reminder', async () => {
    const reminderNotification = {
      ...appointmentNotification,
      id: 'appointment-reminder-1',
      event: 'REMINDER',
      appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
      previousAppointmentDate: null,
      previousHour: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json([reminderNotification])),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications?locale=en-US'),
    );
    expect(await screen.findByText('1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(
      await screen.findByText(
        'appointmentEvent.reminderTomorrow:Alex Therapist,10:00',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('appointmentCashPayment:$50.00'),
    ).toBeInTheDocument();
  });

  test('shows the customer name and time to the therapist for a reminder', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'therapist-1', role: 'THERAPIST' } },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          {
            ...appointmentNotification,
            id: 'therapist-reminder-1',
            event: 'REMINDER',
            appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
            hour: 9,
            counterpartyName: 'Casey Customer',
            previousAppointmentDate: null,
            previousHour: null,
            priceCents: null,
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications?locale=en-US'),
    );
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(
      await screen.findByText(
        'appointmentEvent.reminderTomorrow:Casey Customer,09:00',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('appointmentCashPayment:$50.00'),
    ).not.toBeInTheDocument();
  });

  test.each([
    { days: 0, text: 'appointmentEvent.reminderToday:Alex Therapist,10:00' },
    { days: -1, text: 'appointmentEvent.reminder:Alex Therapist,10:00' },
  ])(
    'does not call a reminder $days days away a reminder for tomorrow',
    async ({ days, text }) => {
      const user = userEvent.setup();
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json([
            {
              ...appointmentNotification,
              event: 'REMINDER',
              appointmentDate: addCalendarDays(getCurrentDateInFlorida(), days),
            },
          ]),
        ),
      );
      render(<NotificationBell />);

      await user.click(screen.getByRole('button', { name: 'open' }));

      expect(await screen.findByText(text)).toBeInTheDocument();
    },
  );

  test('counts unread changes for the therapist until the panel is opened', async () => {
    const user = userEvent.setup();
    signInAsTherapist();
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'PATCH'
          ? new Response(null, { status: 204 })
          : Response.json([cancelledNotification]),
      );
    vi.stubGlobal('fetch', fetchMock);
    render(<NotificationBell />);

    expect(await screen.findByText('1')).toBeInTheDocument();
    expect(toast.info).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(await screen.findByText('new')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/notifications',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ notificationIds: ['appointment-event-2'] }),
      }),
    );
    expect(screen.queryByText('1')).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'viewAppointments' }),
    ).toHaveAttribute('href', '/therapeutic-appointments');
  });

  test('alerts the therapist when a customer changes an appointment', async () => {
    signInAsTherapist();
    let notifications = [appointmentNotification];
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => Response.json(notifications)),
    );
    render(<NotificationBell />);
    expect(await screen.findByText('1')).toBeInTheDocument();

    notifications = [cancelledNotification, appointmentNotification];
    window.dispatchEvent(new Event('notifications:refresh'));

    expect(await screen.findByText('2')).toBeInTheDocument();
    expect(toast.info).toHaveBeenCalledOnce();
    expect(toast.info).toHaveBeenCalledWith(
      expect.objectContaining({
        type: AppointmentNoticeText,
        props: {
          notification: expect.objectContaining({ event: 'CANCELLED' }),
        },
      }),
      { description: 'Jan 5, 2027 · 10:00' },
    );
  });

  test('does not count the changes that customers made themselves', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());

    expect(screen.queryByText('1')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(
      await screen.findByText('appointmentEvent.rescheduled:Alex Therapist'),
    ).toBeInTheDocument();
  });

  test('keeps the last notifications and says when they cannot be updated', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const user = userEvent.setup();
    let isAvailable = true;
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async () =>
          isAvailable
            ? Response.json([appointmentNotification])
            : Response.json({ error: 'Failed' }, { status: 500 }),
        ),
    );
    render(<NotificationBell />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    await screen.findByText('appointmentEvent.rescheduled:Alex Therapist');

    isAvailable = false;
    window.dispatchEvent(new Event('notifications:refresh'));

    expect(await screen.findByRole('alert')).toHaveTextContent('loadError');
    expect(
      screen.getByText('appointmentEvent.rescheduled:Alex Therapist'),
    ).toBeInTheDocument();
    expect(screen.queryByText('empty')).not.toBeInTheDocument();
  });

  test.each([
    {
      role: 'USER',
      id: 'customer-1',
      counterpartyName: 'Alex Therapist',
      priceCents: 5_000,
      event: 'BOOKED',
      expectedPrice: true,
    },
    {
      role: 'THERAPIST',
      id: 'therapist-1',
      counterpartyName: 'Casey Customer',
      priceCents: 5_000,
      event: 'BOOKED',
      expectedPrice: false,
    },
    {
      role: 'USER',
      id: 'customer-1',
      counterpartyName: 'Alex Therapist',
      priceCents: null,
      event: 'CANCELLED',
      expectedPrice: false,
    },
    {
      role: 'THERAPIST',
      id: 'therapist-1',
      counterpartyName: 'Casey Customer',
      priceCents: null,
      event: 'CANCELLED',
      expectedPrice: false,
    },
  ])(
    'HU4.8 displays $event appointment notifications for $role',
    async ({
      role,
      id,
      counterpartyName,
      priceCents,
      event,
      expectedPrice,
    }) => {
      const user = userEvent.setup();
      mockUseSession.mockReturnValue({
        data: { user: { id, role } },
      });
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json([
            {
              ...appointmentNotification,
              event,
              counterpartyName,
              priceCents,
            },
          ]),
        ),
      );
      render(<NotificationBell />);

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith('/api/notifications?locale=en-US'),
      );
      await user.click(screen.getByRole('button', { name: 'open' }));

      expect(
        await screen.findByText(
          `appointmentEvent.${event.toLowerCase()}:${counterpartyName}`,
        ),
      ).toBeInTheDocument();
      if (expectedPrice) {
        expect(
          screen.getByText('appointmentCashPayment:$50.00'),
        ).toBeInTheDocument();
      } else {
        expect(
          screen.queryByText('appointmentCashPayment:$50.00'),
        ).not.toBeInTheDocument();
      }
    },
  );

  describe('for staff', () => {
    const buildLowStock = (
      stock: number,
      createdAt = '2026-12-12T12:00:00.000Z',
    ) => ({
      id: 'product-1',
      type: 'LOW_STOCK',
      productId: 'product-1',
      productName: 'Rosa de cuarzo',
      stock,
      minStock: 15,
      createdAt,
    });

    const mockNotifications = (notifications: unknown[]) =>
      vi
        .mocked(fetch)
        .mockImplementation(async () => Response.json(notifications));

    const refreshNotifications = async (notifications: unknown[]) => {
      mockNotifications(notifications);
      const previousCallCount = vi.mocked(fetch).mock.calls.length;
      window.dispatchEvent(new Event('notifications:refresh'));
      await waitFor(() =>
        expect(vi.mocked(fetch).mock.calls.length).toBeGreaterThan(
          previousCallCount,
        ),
      );
    };

    const openPanel = async () => {
      const user = userEvent.setup();
      render(<NotificationBell />);
      await user.click(screen.getByRole('button', { name: 'open' }));
      return user;
    };

    beforeEach(() => {
      mockUseSession.mockReturnValue({
        data: { user: { id: 'admin-1', role: 'ADMIN' } },
      });
    });

    test('shows the minimum of the product in the alert', async () => {
      mockNotifications([buildLowStock(5)]);
      await openPanel();

      expect(
        await screen.findByText(/lowStockQuantity:5,15/),
      ).toBeInTheDocument();
      expect(screen.getByText('lowStock:Rosa de cuarzo')).toBeInTheDocument();
    });

    test('shows a dismissed alert again when the stock drops again', async () => {
      mockNotifications([buildLowStock(5)]);
      const user = await openPanel();
      await user.click(
        await screen.findByRole('button', { name: 'resolveLowStock' }),
      );
      expect(screen.getByText('empty')).toBeInTheDocument();

      await refreshNotifications([buildLowStock(5)]);
      expect(screen.getByText('empty')).toBeInTheDocument();

      await refreshNotifications([]);
      await waitFor(() =>
        expect(
          window.localStorage.getItem(
            'breathecoherence-dismissed-low-stock-admin-1',
          ),
        ).toBe('[]'),
      );
      await refreshNotifications([buildLowStock(5)]);

      expect(
        await screen.findByText('lowStock:Rosa de cuarzo'),
      ).toBeInTheDocument();
    });

    test('shows a dismissed alert again when the stock drops further', async () => {
      mockNotifications([buildLowStock(5)]);
      const user = await openPanel();
      await user.click(
        await screen.findByRole('button', { name: 'resolveLowStock' }),
      );

      await refreshNotifications([
        buildLowStock(4, '2026-12-13T12:00:00.000Z'),
      ]);

      expect(
        await screen.findByText(/lowStockQuantity:4,15/),
      ).toBeInTheDocument();
    });

    test('shows a dismissed alert again when the stock went up and down while the browser was closed', async () => {
      mockNotifications([buildLowStock(5)]);
      const user = await openPanel();
      await user.click(
        await screen.findByRole('button', { name: 'resolveLowStock' }),
      );
      expect(screen.getByText('empty')).toBeInTheDocument();
      cleanup();

      mockNotifications([buildLowStock(5, '2026-12-14T12:00:00.000Z')]);
      await openPanel();

      expect(
        await screen.findByText('lowStock:Rosa de cuarzo'),
      ).toBeInTheDocument();
    });

    test('keeps the last notifications and says when they cannot be loaded', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      mockNotifications([buildLowStock(5)]);
      await openPanel();
      await screen.findByText('lowStock:Rosa de cuarzo');

      vi.mocked(fetch).mockImplementation(async () =>
        Response.json({ error: 'Failed' }, { status: 500 }),
      );
      window.dispatchEvent(new Event('notifications:refresh'));

      expect(await screen.findByRole('alert')).toHaveTextContent('loadError');
      expect(screen.getByText('lowStock:Rosa de cuarzo')).toBeInTheDocument();

      await refreshNotifications([]);
      await waitFor(() =>
        expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
      );
      expect(screen.getByText('empty')).toBeInTheDocument();
    });
  });

  test('stops asking for notices while the tab is hidden', async () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    const waitFor = (milliseconds: number) =>
      act(() => vi.advanceTimersByTimeAsync(milliseconds));
    signInAsStaff();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json([])),
    );
    render(<NotificationBell />);

    visibility.mockReturnValue('hidden');
    await waitFor(90_000);
    expect(fetch).toHaveBeenCalledTimes(1);

    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(0);
    expect(fetch).toHaveBeenCalledTimes(2);

    await waitFor(30_000);
    expect(fetch).toHaveBeenCalledTimes(3);
    visibility.mockRestore();
    vi.useRealTimers();
  });

  test('replaces the staff notices at once when the role changes', async () => {
    const customerRequest = Promise.withResolvers<Response>();
    signInAsStaff();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json([returnNotification]))
        .mockReturnValueOnce(customerRequest.promise),
    );
    const user = userEvent.setup();
    const { rerender } = render(<NotificationBell />);
    await user.click(screen.getByRole('button', { name: 'open' }));
    await screen.findByRole('button', { name: 'approve' });

    mockUseSession.mockReturnValue({
      data: { user: { id: 'employee-1', role: 'USER' } },
    });
    rerender(<NotificationBell />);

    expect(await screen.findByText('empty')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);

    customerRequest.resolve(Response.json([appointmentNotification]));
    expect(
      await screen.findByText('appointmentEvent.rescheduled:Alex Therapist'),
    ).toBeInTheDocument();
  });

  test('says when another person already reviewed the request and drops it', async () => {
    signInAsStaff();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(Response.json([returnNotification]))
        .mockResolvedValueOnce(
          Response.json(
            { error: 'x', errorCode: 'ReturnRequestAlreadyResolvedError' },
            { status: 409 },
          ),
        )
        .mockResolvedValueOnce(Response.json([])),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);
    await user.click(screen.getByRole('button', { name: 'open' }));

    await user.click(await screen.findByRole('button', { name: 'approve' }));

    expect(await screen.findByText('empty')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('alreadyReviewed');
    expect(toast.success).not.toHaveBeenCalled();
    expect(mockRouter.refresh).toHaveBeenCalledOnce();
  });

  test.each([
    { requestType: 'RETURN', message: 'approvedToast' },
    { requestType: 'EXCHANGE', message: 'exchangeApprovedToast' },
  ])(
    'shows staff what they approve and refreshes the page for $requestType',
    async ({ requestType, message }) => {
      signInAsStaff();
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          Response.json([{ ...returnNotification, requestType }]),
        )
        .mockResolvedValueOnce(Response.json({ id: 'return-1' }))
        .mockImplementation(async () => Response.json([]));
      vi.stubGlobal('fetch', fetchMock);
      const user = userEvent.setup();
      render(<NotificationBell />);

      expect(await screen.findByText('1')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'open' }));
      expect(
        screen.getByText(`requestTitle.${requestType}:Casey Customer,order-1`),
      ).toBeInTheDocument();
      expect(screen.getByText('units:2')).toBeInTheDocument();
      expect(screen.getByText('Olive')).toBeInTheDocument();
      expect(screen.getByText('reason:It arrived broken')).toBeInTheDocument();
      expect(
        screen.getByText(`approvalEffect.${requestType}`),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'approve' }));

      await waitFor(() => expect(toast.success).toHaveBeenCalledWith(message));
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/return-requests/return-1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ status: 'APPROVED' }),
        }),
      );
      expect(mockRouter.refresh).toHaveBeenCalledOnce();
    },
  );

  test.each([
    {
      refund: { provider: 'STRIPE', status: 'SUCCEEDED', isSent: true },
      kind: 'success' as const,
      message: 'refundSentToast:$26.50',
    },
    {
      refund: { provider: 'STRIPE', status: 'PENDING', isSent: true },
      kind: 'success' as const,
      message: 'refundSentToast:$26.50',
    },
    {
      refund: { provider: 'PAYPAL', status: 'FAILED', isSent: false },
      kind: 'warning' as const,
      message: 'refundFailedToast:$26.50',
    },
    {
      refund: { provider: 'STRIPE', status: 'PENDING', isSent: false },
      kind: 'warning' as const,
      message: 'refundFailedToast:$26.50',
    },
    {
      refund: { provider: null, status: 'PENDING', isSent: false },
      kind: 'info' as const,
      message: 'refundByHandToast:$26.50',
    },
  ])(
    'shows the money before approving and says what happened: $message',
    async ({ refund, kind, message }) => {
      signInAsStaff();
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValueOnce(
            Response.json([{ ...returnNotification, refundCents: 2650 }]),
          )
          .mockResolvedValueOnce(
            Response.json({
              id: 'return-1',
              refund: { ...refund, amountCents: 2650 },
            }),
          )
          .mockImplementation(async () => Response.json([])),
      );
      const user = userEvent.setup();
      render(<NotificationBell />);
      await user.click(screen.getByRole('button', { name: 'open' }));
      expect(
        await screen.findByText('approvalRefund:$26.50'),
      ).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'approve' }));

      await waitFor(() => expect(toast[kind]).toHaveBeenCalledWith(message));
    },
  );

  test.each([
    { provider: 'STRIPE', text: 'unfinishedRefund:$26.50,order-1' },
    { provider: null, text: 'refundByHand:$26.50,order-1' },
  ])('keeps a refund to finish in sight: $text', async ({ provider, text }) => {
    signInAsStaff();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          {
            id: 'refund-1',
            type: 'REFUND',
            orderId: 'order-1',
            amountCents: 2650,
            status: 'PENDING',
            provider,
            createdAt: '2026-12-12T12:00:00.000Z',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    expect(await screen.findByText('1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'viewOrders' })).toHaveAttribute(
      'href',
      '/dashboard/orders',
    );
  });

  test('shows staff a payment that was received without stock', async () => {
    signInAsStaff();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          {
            id: 'order-1',
            type: 'UNFULFILLED_PAYMENT',
            orderId: 'order-1',
            createdAt: '2026-12-12T12:00:00.000Z',
            customerName: null,
            customerEmail: 'casey@example.com',
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    expect(await screen.findByText('1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(
      screen.getByText('unfulfilledPayment:casey@example.com,order-1'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'viewOrders' })).toHaveAttribute(
      'href',
      '/dashboard/orders',
    );
  });
});
