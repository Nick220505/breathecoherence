import '@testing-library/jest-dom/vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
  getDayOfWeek,
} from '@/features/appointments/dates';
import type {
  CustomerAppointment,
  PublicTherapistSchedule,
} from '@/features/appointments/types';

import { CustomerAppointments } from './customer-appointments';

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
const newAppointmentDate = addCalendarDays(appointmentDate, 1);
const initialAppointments: CustomerAppointment[] = [
  {
    id: 'appointment-1',
    therapistId: 'therapist-1',
    appointmentDate,
    hour: 9,
    status: 'BOOKED',
    therapistName: 'Alex Therapist',
  },
];
const schedules: PublicTherapistSchedule[] = [
  {
    therapistId: 'therapist-1',
    therapistName: 'Alex Therapist',
    slots: [
      {
        dayOfWeek: getDayOfWeek(newAppointmentDate),
        hour: 10,
        isAvailable: true,
      },
    ],
  },
];

const renderCustomerAppointments = () =>
  render(
    <CustomerAppointments
      appointments={initialAppointments}
      schedules={schedules}
    />,
  );

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CustomerAppointments', () => {
  test('cancels the selected appointment from the customer profile', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({
        action: 'CANCELLED',
        appointmentId: 'appointment-1',
        appointmentDate,
        hour: 9,
        status: 'CANCELLED',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'cancel' }));
    await user.click(screen.getByRole('button', { name: 'confirmCancel' }));

    await waitFor(() => expect(screen.getByText('empty')).toBeInTheDocument());
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/therapeutic-appointments/bookings/appointment-1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ action: 'cancel' }),
      }),
    );
  });

  test('reschedules an appointment to a slot available for its therapist', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'PATCH'
          ? Response.json({
              action: 'RESCHEDULED',
              appointmentId: 'appointment-2',
              appointmentDate: newAppointmentDate,
              hour: 10,
              status: 'BOOKED',
              previousAppointmentDate: appointmentDate,
              previousHour: 9,
            })
          : Response.json([]),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'reschedule' }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/therapeutic-appointments/availability'),
        expect.objectContaining({ cache: 'no-store' }),
      ),
    );

    fireEvent.change(screen.getByLabelText('date'), {
      target: { value: newAppointmentDate },
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole('button', { name: 'confirmReschedule' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/therapeutic-appointments/bookings/appointment-1',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({
            action: 'reschedule',
            appointmentDate: newAppointmentDate,
            hour: 10,
          }),
        }),
      ),
    );
    expect(screen.getByRole('article')).toHaveTextContent('10:00');
  });
});
