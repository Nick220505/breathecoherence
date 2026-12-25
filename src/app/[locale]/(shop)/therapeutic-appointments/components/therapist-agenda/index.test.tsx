import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
} from '@/features/appointments/dates';
import type {
  ScheduledAppointmentSlot,
  TherapistAppointmentDetails,
} from '@/features/appointments/types';

import { TherapistAgenda } from './index';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () => (key: string, values?: { count: number }) =>
    values ? `${key}:${values.count}` : key,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const monday = addCalendarDays(getCurrentWeekStart(), 7);
const appointment: TherapistAppointmentDetails = {
  appointmentDate: monday,
  hour: 9,
  status: 'BOOKED',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};
const fetchMock = vi.fn();
let appointments: TherapistAppointmentDetails[] = [];
let slots: ScheduledAppointmentSlot[] = [];

const getSlot = (
  hour: number,
  status: ScheduledAppointmentSlot['status'],
): ScheduledAppointmentSlot => ({
  therapistId: 'therapist-1',
  appointmentDate: monday,
  hour,
  status,
});

const renderAgenda = (initialDate = monday) =>
  render(
    <TherapistAgenda
      therapistId="therapist-1"
      initialDate={initialDate}
      initialSlots={slots}
      initialAppointments={appointments}
    />,
  );

const getBlockRequests = () =>
  fetchMock.mock.calls
    .filter(([, options]) => options?.method === 'PUT')
    .map(([url, options]) => ({ url, body: JSON.parse(options.body) }));

beforeEach(() => {
  vi.clearAllMocks();
  appointments = [appointment];
  slots = [
    getSlot(9, 'BOOKED'),
    getSlot(10, 'AVAILABLE'),
    getSlot(11, 'AVAILABLE'),
  ];
  fetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
    if (options?.method === 'PUT') return new Response(null, { status: 204 });
    return Response.json(
      url.includes('/therapist-details') ? appointments : slots,
    );
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('TherapistAgenda', () => {
  test('shows who booked each hour and the appointment details', async () => {
    const user = userEvent.setup();
    renderAgenda();

    await user.click(
      screen.getByRole('button', { name: 'Monday 09:00, Casey Customer' }),
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('casey@example.com');
  });

  test('shows the agenda of today and moves between days', async () => {
    const user = userEvent.setup();
    const tuesday = addCalendarDays(monday, 1);
    vi.setSystemTime(new Date(`${tuesday}T15:00:00.000Z`));
    const wednesday = addCalendarDays(monday, 2);
    appointments = [
      { ...appointment, appointmentDate: tuesday },
      { ...appointment, appointmentDate: wednesday, customerName: 'Robin' },
    ];
    renderAgenda(tuesday);
    expect(screen.getByRole('button', { name: 'week' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'day' }));

    expect(
      screen.getByRole('button', { name: 'Tuesday 09:00, Casey Customer' }),
    ).toHaveTextContent('casey@example.com');
    expect(screen.queryByText('Robin')).not.toBeInTheDocument();
    expect(screen.getByText('appointmentCount:1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'nextDay' }));
    expect(
      screen.getByRole('button', { name: 'Wednesday 09:00, Robin' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Casey Customer')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'today' }));
    expect(screen.getByText('Casey Customer')).toBeInTheDocument();
  });

  test('opens the day view on today when the week view starts on the next week', async () => {
    const user = userEvent.setup();
    const friday = addCalendarDays(monday, -3);
    vi.setSystemTime(new Date(`${friday}T21:05:00.000Z`));
    appointments = [{ ...appointment, appointmentDate: friday, hour: 16 }];
    renderAgenda(monday);

    await user.click(screen.getByRole('button', { name: 'day' }));

    expect(
      screen.getByRole('button', { name: 'Friday 16:00, Casey Customer' }),
    ).toBeVisible();
  });

  test('loads the next week when the day view leaves the current one', async () => {
    const user = userEvent.setup();
    const sunday = addCalendarDays(monday, 6);
    vi.setSystemTime(new Date(`${sunday}T15:00:00.000Z`));
    renderAgenda(sunday);
    await user.click(screen.getByRole('button', { name: 'day' }));

    await user.click(screen.getByRole('button', { name: 'nextDay' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/therapeutic-appointments/therapist-details?weekStart=${addCalendarDays(monday, 7)}`,
        { cache: 'no-store', signal: expect.any(AbortSignal) },
      ),
    );
  });

  test('blocks a single free hour', async () => {
    const user = userEvent.setup();
    renderAgenda();

    await user.click(
      screen.getByRole('button', { name: 'Monday 10:00, available' }),
    );
    slots = [
      getSlot(9, 'BOOKED'),
      getSlot(10, 'BLOCKED'),
      getSlot(11, 'AVAILABLE'),
    ];
    await user.click(screen.getByRole('button', { name: 'blockHour' }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Monday 10:00, blocked' }),
      ).toBeInTheDocument(),
    );
    expect(getBlockRequests()).toEqual([
      {
        url: '/api/therapeutic-appointments/blocks',
        body: { blockDate: monday, hours: [10], isBlocked: true },
      },
    ]);
    expect(toast.success).toHaveBeenCalledWith('blockSaved');
  });

  test('blocks every free hour of a day and keeps its appointments', async () => {
    const user = userEvent.setup();
    renderAgenda();

    await user.click(
      screen.getByRole('button', { name: 'Monday 10:00, available' }),
    );
    await user.click(screen.getByRole('button', { name: 'blockDay' }));

    await waitFor(() => expect(getBlockRequests()).toHaveLength(1));
    expect(getBlockRequests()[0].body).toEqual({
      blockDate: monday,
      hours: [10, 11],
      isBlocked: true,
    });
  });

  test('removes a block', async () => {
    const user = userEvent.setup();
    slots = [getSlot(10, 'BLOCKED')];
    renderAgenda();

    await user.click(
      screen.getByRole('button', { name: 'Monday 10:00, blocked' }),
    );
    await user.click(screen.getByRole('button', { name: 'unblockHour' }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('blockRemoved'),
    );
    expect(getBlockRequests()[0].body).toEqual({
      blockDate: monday,
      hours: [10],
      isBlocked: false,
    });
  });

  test('explains when an hour was booked before it could be blocked', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, options?: RequestInit) =>
      options?.method === 'PUT'
        ? Response.json(
            {
              error: 'Only free future hours can be blocked',
              errorCode: 'ScheduleBlockNotAllowedError',
            },
            { status: 409 },
          )
        : Response.json(
            url.includes('/therapist-details') ? appointments : slots,
          ),
    );
    renderAgenda();

    await user.click(
      screen.getByRole('button', { name: 'Monday 11:00, available' }),
    );
    await user.click(screen.getByRole('button', { name: 'blockHour' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('blockNotAllowed'),
    );
  });

  test('ignores the hours of other therapists', () => {
    slots = [{ ...getSlot(10, 'AVAILABLE'), therapistId: 'therapist-2' }];
    renderAgenda();

    expect(
      screen.queryByRole('button', { name: /Monday 10:00/ }),
    ).not.toBeInTheDocument();
  });

  test('shows the new weekly hours right after they are saved', async () => {
    slots = [];
    renderAgenda();
    expect(
      screen.queryByRole('button', { name: /Monday 10:00/ }),
    ).not.toBeInTheDocument();

    slots = [getSlot(10, 'AVAILABLE')];
    window.dispatchEvent(new Event('appointments:refresh'));

    expect(
      await screen.findByRole('button', { name: 'Monday 10:00, available' }),
    ).toBeInTheDocument();
  });

  test('keeps showing an appointment that was booked on a weekend', () => {
    appointments = [
      { ...appointment, appointmentDate: addCalendarDays(monday, 5) },
    ];
    renderAgenda();

    expect(
      screen.getByRole('button', { name: 'Saturday 09:00, Casey Customer' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sunday')).not.toBeInTheDocument();
  });

  test('HU4.6 shows new appointments without reloading the page', async () => {
    vi.useFakeTimers();
    appointments = [];
    slots = [];
    renderAgenda();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByText('Casey Customer')).not.toBeInTheDocument();

    appointments = [appointment];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(screen.getByText('Casey Customer')).toBeInTheDocument();
  });

  test('warns when the agenda cannot be refreshed', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockImplementation(async () =>
      Response.json({ error: 'Failed' }, { status: 500 }),
    );
    renderAgenda();

    expect(await screen.findByRole('alert')).toHaveTextContent('loadError');
  });
});
