import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
} from '@/features/appointments/dates';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';

import { TherapistSchedule } from './index';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () =>
    Object.assign(
      (key: string, values?: Record<string, string>) =>
        values ? `${key}:${JSON.stringify(values)}` : key,
      { has: () => true },
    ),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const initialWeekStart = addCalendarDays(getCurrentWeekStart(), 7);
const availableSlot: ScheduledAppointmentSlot = {
  therapistId: 'therapist-1',
  appointmentDate: initialWeekStart,
  hour: 9,
  status: 'AVAILABLE',
};
const fetchMock = vi.fn();
let slots: ScheduledAppointmentSlot[] = [];

const renderSchedule = ({ isBookable = false } = {}) =>
  render(
    <TherapistSchedule
      therapistId="therapist-1"
      therapistName="Alex Therapist"
      isBookable={isBookable}
      customerName={isBookable ? 'Casey Customer' : null}
      customerEmail={isBookable ? 'casey@example.com' : null}
      initialWeekStart={initialWeekStart}
      lastBookableDate={addCalendarDays(initialWeekStart, 9)}
      initialSlots={slots}
    />,
  );

beforeEach(() => {
  vi.clearAllMocks();
  slots = [availableSlot];
  fetchMock.mockImplementation(async () => Response.json(slots));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('TherapistSchedule', () => {
  test('shows the open hours without buttons to people who cannot book', () => {
    renderSchedule();

    expect(screen.getByText('09:00')).toBeInTheDocument();
    expect(screen.getAllByText('noOpenHours')).toHaveLength(4);
    expect(
      screen.queryByRole('button', { name: /09:00/ }),
    ).not.toBeInTheDocument();
  });

  test('offers only weekdays', () => {
    renderSchedule();

    expect(screen.getByText('Friday')).toBeInTheDocument();
    expect(screen.queryByText('Saturday')).not.toBeInTheDocument();
    expect(screen.queryByText('Sunday')).not.toBeInTheDocument();
  });

  test('navigates between calendar weeks without going back to past ones', async () => {
    const user = userEvent.setup();
    renderSchedule();

    const weekLabel = screen.getByText(/ - /);
    const initialLabel = weekLabel.textContent;
    const previousWeek = screen.getByRole('button', { name: 'previousWeek' });
    expect(previousWeek).toBeDisabled();

    const nextWeek = screen.getByRole('button', { name: 'nextWeek' });
    await user.click(nextWeek);
    expect(weekLabel.textContent).not.toBe(initialLabel);
    expect(nextWeek).toBeDisabled();

    await user.click(previousWeek);
    expect(weekLabel.textContent).toBe(initialLabel);
  });

  test('HU4.6 refreshes the slots every thirty seconds', async () => {
    vi.useFakeTimers();
    renderSchedule({ isBookable: true });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: /Monday 09:00, available/ }),
    ).toBeInTheDocument();

    slots = [];
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('noOpenHours')).toHaveLength(5);
  });

  test('stops asking for slots while the tab is hidden', async () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get');
    renderSchedule({ isBookable: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    visibility.mockReturnValue('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(90_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    visibility.mockReturnValue('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    visibility.mockRestore();
  });

  test('lets a signed-in customer confirm an available slot', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(
      async (_url: string, options?: RequestInit) => {
        if (options?.method !== 'POST') return Response.json(slots);

        slots = [{ ...availableSlot, status: 'BOOKED' }];
        return Response.json({
          appointmentDate: initialWeekStart,
          hour: 9,
          priceCents: 5_000,
          status: 'BOOKED',
        });
      },
    );
    renderSchedule({ isBookable: true });

    await user.click(
      screen.getByRole('button', {
        name: /Monday 09:00, available/,
      }),
    );

    expect(screen.getByText('Casey Customer')).toBeInTheDocument();
    expect(screen.getByText('casey@example.com')).toBeInTheDocument();
    expect(
      screen.getByText('cashAppointmentFee:{"price":"$50.00"}'),
    ).toBeInTheDocument();
    expect(screen.getByText('cashPaymentOnly')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() =>
      expect(screen.getAllByText('noOpenHours')).toHaveLength(5),
    );
    expect(toast.success).toHaveBeenCalledWith('bookingConfirmed');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/bookings?locale=en',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          therapistId: 'therapist-1',
          appointmentDate: initialWeekStart,
          hour: 9,
        }),
      }),
    );
  });

  test('keeps a new booking when a poll that started before it answers late', async () => {
    const user = userEvent.setup();
    const latePoll = Promise.withResolvers<Response>();
    fetchMock.mockImplementation((_url: string, options?: RequestInit) =>
      options?.method === 'POST'
        ? Promise.resolve(
            Response.json({
              appointmentDate: initialWeekStart,
              hour: 9,
              priceCents: 5_000,
              status: 'BOOKED',
            }),
          )
        : new Promise<Response>(() => undefined),
    );
    fetchMock.mockReturnValueOnce(latePoll.promise);
    renderSchedule({ isBookable: true });

    await user.click(
      screen.getByRole('button', { name: /Monday 09:00, available/ }),
    );
    await user.click(screen.getByRole('button', { name: 'confirm' }));
    await waitFor(() =>
      expect(screen.getAllByText('noOpenHours')).toHaveLength(5),
    );

    await act(async () => latePoll.resolve(Response.json(slots)));

    expect(screen.getAllByText('noOpenHours')).toHaveLength(5);
  });

  test('shows the current state when another customer took the hour first', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(
      async (_url: string, options?: RequestInit) => {
        if (options?.method !== 'POST') return Response.json(slots);

        slots = [{ ...availableSlot, status: 'BOOKED' }];
        return Response.json(
          {
            error: 'Appointment slot is unavailable',
            errorCode: 'AppointmentSlotUnavailableError',
          },
          { status: 409 },
        );
      },
    );
    renderSchedule({ isBookable: true });

    await user.click(
      screen.getByRole('button', { name: /Monday 09:00, available/ }),
    );
    await user.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() =>
      expect(screen.getAllByText('noOpenHours')).toHaveLength(5),
    );
    expect(toast.error).toHaveBeenCalledWith('slotUnavailable');
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
  });

  test('explains that the customer has too many appointments', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (_url: string, options?: RequestInit) =>
      options?.method === 'POST'
        ? Response.json(
            { error: 'x', errorCode: 'TooManyAppointmentsError' },
            { status: 409 },
          )
        : Response.json(slots),
    );
    renderSchedule({ isBookable: true });

    await user.click(
      screen.getByRole('button', { name: /Monday 09:00, available/ }),
    );
    await user.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'tooManyAppointments:{"count":3}',
      ),
    );
  });

  test('hides the hours that are booked', () => {
    slots = [{ ...availableSlot, status: 'BOOKED' }];
    renderSchedule({ isBookable: true });

    expect(screen.getAllByText('noOpenHours')).toHaveLength(5);
    expect(
      screen.queryByRole('button', { name: /Monday 09:00/ }),
    ).not.toBeInTheDocument();
  });

  test('hides the hours that are blocked', () => {
    slots = [{ ...availableSlot, status: 'BLOCKED' }];
    renderSchedule({ isBookable: true });

    expect(screen.getAllByText('noOpenHours')).toHaveLength(5);
    expect(
      screen.queryByRole('button', { name: /Monday 09:00/ }),
    ).not.toBeInTheDocument();
  });

  test('ignores the hours of other therapists', () => {
    slots = [{ ...availableSlot, therapistId: 'therapist-2' }];
    renderSchedule({ isBookable: true });

    expect(screen.getAllByText('noOpenHours')).toHaveLength(5);
  });
});
