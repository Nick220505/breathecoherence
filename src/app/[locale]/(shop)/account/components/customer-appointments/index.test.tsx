import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentWeekStart,
} from '@/features/appointments/dates';
import type {
  CustomerAppointment,
  ScheduledAppointmentSlot,
} from '@/features/appointments/types';
import { getFirst } from '@/lib/get-first';

import { CustomerAppointments } from './index';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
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
const slots: ScheduledAppointmentSlot[] = [
  {
    therapistId: 'therapist-1',
    appointmentDate: newAppointmentDate,
    hour: 10,
    status: 'AVAILABLE',
  },
  {
    therapistId: 'therapist-1',
    appointmentDate: newAppointmentDate,
    hour: 11,
    status: 'BLOCKED',
  },
  {
    therapistId: 'therapist-2',
    appointmentDate: newAppointmentDate,
    hour: 12,
    status: 'AVAILABLE',
  },
];

const renderCustomerAppointments = () =>
  render(<CustomerAppointments appointments={initialAppointments} />);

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
      '/api/therapeutic-appointments/bookings/appointment-1?locale=en',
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
          : Response.json(slots),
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
    await waitFor(() =>
      expect(
        screen.getAllByRole('option').map((option) => option.textContent),
      ).toEqual(['chooseTime', '10:00']),
    );
    expect(
      screen.getByRole('button', { name: 'confirmReschedule' }),
    ).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('time'), '10:00');
    await user.click(screen.getByRole('button', { name: 'confirmReschedule' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/therapeutic-appointments/bookings/appointment-1?locale=en',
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

  test('saves the hour that is shown after changing only the date', async () => {
    const user = userEvent.setup();
    const secondDate = addCalendarDays(newAppointmentDate, 1);
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'PATCH'
          ? Response.json({
              action: 'RESCHEDULED',
              appointmentId: 'appointment-2',
              appointmentDate: secondDate,
              hour: 10,
              status: 'BOOKED',
              previousAppointmentDate: appointmentDate,
              previousHour: 9,
            })
          : Response.json([
              slots[0],
              { ...slots[0], appointmentDate: secondDate, hour: 9 },
              { ...slots[0], appointmentDate: secondDate, hour: 10 },
            ]),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'reschedule' }));
    fireEvent.change(screen.getByLabelText('date'), {
      target: { value: newAppointmentDate },
    });
    await screen.findByRole('option', { name: '10:00' });
    await user.selectOptions(screen.getByLabelText('time'), '10:00');
    fireEvent.change(screen.getByLabelText('date'), {
      target: { value: secondDate },
    });
    await screen.findByRole('option', { name: '09:00' });

    await waitFor(() =>
      expect(screen.getByLabelText('time')).toHaveValue('10'),
    );
    await user.click(screen.getByRole('button', { name: 'confirmReschedule' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/therapeutic-appointments/bookings/appointment-1?locale=en',
        expect.objectContaining({
          body: JSON.stringify({
            action: 'reschedule',
            appointmentDate: secondDate,
            hour: 10,
          }),
        }),
      ),
    );
  });

  test('offers only the hours that are left after another customer takes one', async () => {
    const user = userEvent.setup();
    let currentSlots = slots;
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) => {
        if (options?.method !== 'PATCH') return Response.json(currentSlots);

        currentSlots = [{ ...getFirst(slots), hour: 14 }];
        return Response.json(
          {
            error: 'Appointment slot is unavailable',
            errorCode: 'AppointmentSlotUnavailableError',
          },
          { status: 409 },
        );
      });
    vi.stubGlobal('fetch', fetchMock);
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'reschedule' }));
    fireEvent.change(screen.getByLabelText('date'), {
      target: { value: newAppointmentDate },
    });
    await screen.findByRole('option', { name: '10:00' });
    await user.selectOptions(screen.getByLabelText('time'), '10:00');
    await user.click(screen.getByRole('button', { name: 'confirmReschedule' }));

    expect(
      await screen.findByRole('option', { name: '14:00' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: '10:00' }),
    ).not.toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('slotUnavailable');
    expect(screen.getByLabelText('time')).toHaveDisplayValue('chooseTime');
    expect(
      screen.getByRole('button', { name: 'confirmReschedule' }),
    ).toBeDisabled();
  });

  test('connects the date error to the date field', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockImplementation(async (_url: string, options?: RequestInit) =>
        options?.method === 'PATCH'
          ? Response.json(
              {
                error: 'Appointment slot is unavailable',
                errorCode: 'AppointmentSlotUnavailableError',
              },
              { status: 409 },
            )
          : Response.json(slots),
      );
    vi.stubGlobal('fetch', fetchMock);
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'reschedule' }));
    const dateField = screen.getByLabelText('date');
    fireEvent.change(dateField, { target: { value: newAppointmentDate } });
    await screen.findByRole('option', { name: '10:00' });
    await user.selectOptions(screen.getByLabelText('time'), '10:00');
    await user.click(screen.getByRole('button', { name: 'confirmReschedule' }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith('slotUnavailable'),
    );
    expect(dateField).not.toHaveAccessibleDescription();

    fireEvent.change(dateField, { target: { value: '' } });

    expect(await screen.findByRole('alert')).toHaveTextContent('invalidDate');
    expect(dateField).toBeInvalid();
    expect(dateField).toHaveAccessibleDescription('invalidDate');
  });
});
