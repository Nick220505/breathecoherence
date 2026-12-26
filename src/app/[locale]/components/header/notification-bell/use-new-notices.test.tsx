import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { AppointmentNotification } from '@/features/appointments/types';
import type {
  Notification,
  OrderNotification,
} from '@/features/notifications/types';

import { useNewNotices } from './use-new-notices';

const mockFetch = vi.fn<typeof fetch>();
const onRead = vi.fn();

const buildAppointmentNotice = (
  id: string,
  isUnread = true,
): AppointmentNotification => ({
  id,
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  isUnread,
  createdAt: '2026-12-12T12:00:00.000Z',
});
const orderNotice: OrderNotification = {
  id: 'order-1',
  type: 'ORDER',
  orderId: 'order-1',
  status: 'SHIPPED',
  isPaidWithoutStock: false,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const renderNotices = async (notifications: Notification[], isOpen = true) => {
  const view = renderHook((props) => useNewNotices({ ...props, onRead }), {
    initialProps: { isOpen, notifications },
  });
  await act(async () => undefined);
  return view;
};

beforeEach(() => {
  vi.stubGlobal('fetch', mockFetch);
  mockFetch.mockImplementation(async () => Response.json({}));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useNewNotices', () => {
  test('saves as read only the unread appointment notices', async () => {
    const { result } = await renderNotices([
      buildAppointmentNotice('unread'),
      buildAppointmentNotice('already-read', false),
      orderNotice,
    ]);

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/therapeutic-appointments/notifications',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ notificationIds: ['unread'] }),
      }),
    );
    expect(onRead).toHaveBeenCalledExactlyOnceWith(['unread']);
    expect(result.current.newNoticeIds).toEqual(['unread']);
  });

  test.each([
    {
      reason: 'the list is closed',
      notifications: [buildAppointmentNotice('unread')],
      isOpen: false,
    },
    { reason: 'nothing is unread', notifications: [orderNotice], isOpen: true },
  ])('saves nothing while $reason', async ({ notifications, isOpen }) => {
    await renderNotices(notifications, isOpen);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(onRead).not.toHaveBeenCalled();
  });

  test('keeps marking the first new notice when another one arrives', async () => {
    const { result, rerender } = await renderNotices([
      buildAppointmentNotice('first'),
    ]);

    rerender({
      isOpen: true,
      notifications: [
        buildAppointmentNotice('second'),
        buildAppointmentNotice('first', false),
      ],
    });
    await act(async () => undefined);
    expect(result.current.newNoticeIds).toEqual(['first', 'second']);

    act(() => result.current.clearNewNotices());
    expect(result.current.newNoticeIds).toEqual([]);
  });

  test.each([
    {
      reason: 'the server rejects them',
      respond: async () => new Response(null, { status: 500 }),
    },
    {
      reason: 'there is no connection',
      respond: () => Promise.reject(new Error('Offline')),
    },
  ])('leaves the notices unread when $reason', async ({ respond }) => {
    mockFetch.mockImplementation(respond);

    const { result } = await renderNotices([buildAppointmentNotice('unread')]);

    expect(onRead).not.toHaveBeenCalled();
    expect(result.current.newNoticeIds).toEqual([]);
    expect(console.error).toHaveBeenCalledOnce();
  });
});
