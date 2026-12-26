import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { AppointmentNotification } from '@/features/appointments/types';
import type { OrderNotification } from '@/features/notifications/types';

import { useNotifications } from './use-notifications';

const REFRESH_INTERVAL_MS = 30_000;

const mockFetch = vi.fn<typeof fetch>();
const onLoad = vi.fn();

const orderNotice: OrderNotification = {
  id: 'order-1',
  type: 'ORDER',
  orderId: 'order-1',
  status: 'SHIPPED',
  isPaidWithoutStock: false,
  createdAt: '2026-12-12T12:00:00.000Z',
};
const appointmentNotice: AppointmentNotification = {
  id: 'appointment-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const wait = (milliseconds: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });

const renderNotifications = async (initialUserId?: string) => {
  const initialProps: { userId?: string } = { userId: initialUserId };
  const view = renderHook(
    ({ userId }) => useNotifications({ userId, role: 'USER', onLoad }),
    {
      initialProps,
      wrapper: ({ children }: { children: ReactNode }) => (
        <NextIntlClientProvider locale="es">{children}</NextIntlClientProvider>
      ),
    },
  );
  await wait(0);
  return view;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', mockFetch);
  mockFetch.mockImplementation(async () =>
    Response.json([orderNotice, appointmentNotice]),
  );
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe('useNotifications', () => {
  test('loads the notices in the language of the page', async () => {
    const { result } = await renderNotifications('user-1');

    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/notifications?locale=es',
    );
    expect(result.current).toMatchObject({
      notifications: [orderNotice, appointmentNotice],
      hasLoadError: false,
    });
  });

  test('asks for nothing when nobody is signed in', async () => {
    const { result } = await renderNotifications();
    await wait(REFRESH_INTERVAL_MS);

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.notifications).toEqual([]);
  });

  test('tells which notices were already known on each load', async () => {
    mockFetch.mockResolvedValueOnce(Response.json([orderNotice]));
    await renderNotifications('user-1');
    expect(onLoad).toHaveBeenLastCalledWith([orderNotice], null);

    await wait(REFRESH_INTERVAL_MS);

    expect(onLoad).toHaveBeenLastCalledWith(
      [orderNotice, appointmentNotice],
      new Set(['order-1']),
    );
  });

  test('loads again when another part of the page asks for it', async () => {
    await renderNotifications('user-1');

    window.dispatchEvent(new Event('notifications:refresh'));
    await wait(0);

    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  test.each([
    {
      reason: 'the server fails',
      respond: async () => new Response(null, { status: 500 }),
    },
    {
      reason: 'there is no connection',
      respond: () => Promise.reject(new Error('Offline')),
    },
  ])(
    'keeps the notices when $reason and recovers later',
    async ({ respond }) => {
      const { result } = await renderNotifications('user-1');
      mockFetch.mockImplementationOnce(respond);

      await wait(REFRESH_INTERVAL_MS);
      expect(result.current.hasLoadError).toBe(true);
      expect(result.current.notifications).toHaveLength(2);

      await wait(REFRESH_INTERVAL_MS);
      expect(result.current.hasLoadError).toBe(false);
    },
  );

  test('removes a notice and marks the others as read', async () => {
    const { result } = await renderNotifications('user-1');

    act(() => result.current.markAsRead(['order-1', 'appointment-1']));
    expect(result.current.notifications).toEqual([
      orderNotice,
      { ...appointmentNotice, isUnread: false },
    ]);

    act(() => result.current.removeNotification('order-1'));
    expect(result.current.notifications).toEqual([
      { ...appointmentNotice, isUnread: false },
    ]);
  });

  test('forgets the notices and stops asking after signing out', async () => {
    const { result, rerender } = await renderNotifications('user-1');

    rerender({ userId: undefined });
    window.dispatchEvent(new Event('notifications:refresh'));
    await wait(REFRESH_INTERVAL_MS);

    expect(result.current.notifications).toEqual([]);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  test.each([
    {
      name: 'answer',
      settle: ({ resolve }: PromiseWithResolvers<Response>) =>
        resolve(Response.json([orderNotice])),
    },
    {
      name: 'error',
      settle: ({ reject }: PromiseWithResolvers<Response>) =>
        reject(new Error('Offline')),
    },
  ])(
    'ignores the late $name about the person who signed out',
    async ({ settle }) => {
      const lateRequest = Promise.withResolvers<Response>();
      mockFetch.mockReturnValueOnce(lateRequest.promise);
      const { result, rerender } = await renderNotifications('user-1');

      rerender({ userId: undefined });
      await act(async () => settle(lateRequest));

      expect(result.current).toMatchObject({
        notifications: [],
        hasLoadError: false,
      });
      expect(onLoad).not.toHaveBeenCalled();
    },
  );

  test('ignores an answer that is still being read when the person signs out', async () => {
    const lateBody = Promise.withResolvers<unknown>();
    const response = Response.json(null);
    vi.spyOn(response, 'json').mockReturnValue(lateBody.promise);
    mockFetch.mockResolvedValueOnce(response);
    const { result, rerender } = await renderNotifications('user-1');

    rerender({ userId: undefined });
    await act(async () => lateBody.resolve([orderNotice]));

    expect(result.current.notifications).toEqual([]);
    expect(onLoad).not.toHaveBeenCalled();
  });
});
