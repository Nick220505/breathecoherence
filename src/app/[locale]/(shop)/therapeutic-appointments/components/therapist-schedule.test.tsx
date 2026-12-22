import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
} from '@/features/appointments/dates';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';

import { TherapistSchedule } from './therapist-schedule';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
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
const initialSchedule = [
  { dayOfWeek: 1, hour: 9, isAvailable: true },
  { dayOfWeek: 2, hour: 10, isAvailable: false },
];

interface ScheduleRenderProps {
  therapistId: string;
  therapistName: string;
  initialSchedule: typeof initialSchedule;
  isEditable: boolean;
  isBookable: boolean;
  customerName: string | null;
  customerEmail: string | null;
  initialWeekStart: string;
  initialBookedSlots: Array<{
    therapistId: string;
    appointmentDate: string;
    hour: number;
  }>;
  initialTherapistAppointments: TherapistAppointmentDetails[];
}

const defaultProps: ScheduleRenderProps = {
  therapistId: 'therapist-1',
  therapistName: 'Alex Therapist',
  initialSchedule,
  isEditable: false,
  isBookable: false,
  customerName: null,
  customerEmail: null,
  initialWeekStart,
  initialBookedSlots: [],
  initialTherapistAppointments: [],
};

const renderSchedule = (props: Partial<ScheduleRenderProps> = {}) =>
  render(<TherapistSchedule {...defaultProps} {...props} />);

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json(defaultProps.initialBookedSlots)),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('TherapistSchedule', () => {
  test('shows available and unavailable labels in read-only mode', () => {
    renderSchedule();

    expect(screen.getAllByText('available').length).toBeGreaterThan(0);
    expect(screen.getAllByText('unavailable').length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('button', { name: /days\.1 9:00/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText('save')).not.toBeInTheDocument();
  });

  test('navigates between calendar weeks', async () => {
    const user = userEvent.setup();
    renderSchedule();

    const weekLabel = screen.getByText(/ - /);
    const initialLabel = weekLabel.textContent;

    await user.click(screen.getByRole('button', { name: 'nextWeek' }));

    expect(weekLabel.textContent).not.toBe(initialLabel);
  });

  test('HU4.6 refreshes occupied slots every thirty seconds', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json(defaultProps.initialBookedSlots));
    vi.stubGlobal('fetch', fetchMock);
    renderSchedule();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test('toggles a slot and saves the therapist schedule', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'PUT'
          ? Response.json(initialSchedule)
          : Response.json(defaultProps.initialBookedSlots),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderSchedule({ isEditable: true });

    const slot = screen.getByRole('button', { name: 'days.1 9:00' });
    expect(slot).toHaveAttribute('aria-pressed', 'true');

    await user.click(slot);
    expect(slot).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([, options]) => options?.method === 'PUT'),
      ).toBe(true),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/schedule',
      expect.objectContaining({ method: 'PUT' }),
    );
    const request = fetchMock.mock.calls.find(
      ([, options]) => options?.method === 'PUT',
    )?.[1];
    expect(typeof request?.body).toBe('string');
    if (typeof request?.body !== 'string')
      throw new Error('Missing request body');
    expect(JSON.parse(request.body).slots).toHaveLength(60);
  });

  test('lets a signed-in customer confirm an available slot', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'POST'
          ? Response.json({
              appointmentDate: addCalendarDays(initialWeekStart, 0),
              hour: 9,
              priceCents: 5_000,
              status: 'BOOKED',
            })
          : Response.json(defaultProps.initialBookedSlots),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderSchedule({
      isBookable: true,
      customerName: 'Casey Customer',
      customerEmail: 'casey@example.com',
    });

    await user.click(
      screen.getByRole('button', {
        name: /days\.1 9:00, available/i,
      }),
    );

    expect(screen.getByText('Casey Customer')).toBeInTheDocument();
    expect(screen.getByText('casey@example.com')).toBeInTheDocument();
    expect(
      screen.getByText('cashAppointmentFee:{"price":"$50.00 USD"}'),
    ).toBeInTheDocument();
    expect(screen.getByText('cashPaymentOnly')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'confirm' }));

    await waitFor(() =>
      expect(screen.getByText('occupied')).toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/bookings',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  test('shows booked slots without exposing customer details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          {
            therapistId: 'therapist-1',
            appointmentDate: initialWeekStart,
            hour: 9,
          },
        ]),
      ),
    );
    renderSchedule();

    await waitFor(() =>
      expect(screen.getByText('occupied')).toBeInTheDocument(),
    );
    expect(screen.queryByText('casey@example.com')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /days\.1 9:00/i }),
    ).not.toBeInTheDocument();
  });

  test('shows appointment details when the owning therapist selects an occupied slot', async () => {
    const user = userEvent.setup();
    const appointmentDetails: TherapistAppointmentDetails[] = [
      {
        appointmentDate: initialWeekStart,
        hour: 9,
        status: 'BOOKED',
        customerName: 'Casey Customer',
        customerEmail: 'casey@example.com',
      },
    ];
    const bookedSlots = [
      {
        therapistId: 'therapist-1',
        appointmentDate: initialWeekStart,
        hour: 9,
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (url: string) =>
          url.includes('/therapist-details')
            ? Response.json(appointmentDetails)
            : Response.json(bookedSlots),
        ),
    );
    renderSchedule({
      isEditable: true,
      initialBookedSlots: bookedSlots,
      initialTherapistAppointments: appointmentDetails,
    });

    await user.click(
      screen.getByRole('button', {
        name: /days\.1 9:00, occupied/i,
      }),
    );

    expect(screen.getByText('Casey Customer')).toBeInTheDocument();
    expect(screen.getByText('casey@example.com')).toBeInTheDocument();
    expect(screen.getByText('appointmentDetailsTitle')).toBeInTheDocument();
  });
});
