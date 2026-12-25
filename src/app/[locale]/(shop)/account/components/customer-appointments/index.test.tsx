import { use, useState } from 'react';
import {
  act,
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

import { CustomerAppointments } from './index';

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: () =>
    Object.assign((key: string) => key, { has: () => true }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const { mockRefresh } = vi.hoisted(() => ({ mockRefresh: vi.fn() }));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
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

const rescheduledAppointments: CustomerAppointment[] = [
  {
    ...initialAppointments[0],
    id: 'appointment-2',
    appointmentDate: newAppointmentDate,
    hour: 10,
  },
];

interface AccountPageProps {
  refreshedAppointments: Promise<CustomerAppointment[]>;
}

const AccountPage = ({ refreshedAppointments }: Readonly<AccountPageProps>) => {
  const [isRefreshed, setIsRefreshed] = useState(false);
  mockRefresh.mockImplementation(() => setIsRefreshed(true));

  return (
    <CustomerAppointments
      appointments={
        isRefreshed ? use(refreshedAppointments) : initialAppointments
      }
    />
  );
};

const renderCustomerAppointments = (
  refreshedAppointments = Promise.resolve(initialAppointments),
) => render(<AccountPage refreshedAppointments={refreshedAppointments} />);

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json([])));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('CustomerAppointments', () => {
  test('shows the appointments that arrive after the first render', () => {
    const { rerender } = render(<CustomerAppointments appointments={[]} />);
    expect(screen.getByText('empty')).toBeInTheDocument();

    rerender(<CustomerAppointments appointments={initialAppointments} />);

    expect(screen.getByRole('article')).toHaveTextContent('Alex Therapist');
  });

  test('keeps the dialog saving until the new list arrives', async () => {
    const user = userEvent.setup();
    const refreshed = Promise.withResolvers<CustomerAppointment[]>();
    const handleNotificationsRefresh = vi.fn();
    window.addEventListener(
      'notifications:refresh',
      handleNotificationsRefresh,
      { once: true },
    );
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ action: 'CANCELLED' })),
    );
    renderCustomerAppointments(refreshed.promise);

    await user.click(screen.getByRole('button', { name: 'cancel' }));
    await user.click(screen.getByRole('button', { name: 'confirmCancel' }));
    await waitFor(() => expect(mockRefresh).toHaveBeenCalledOnce());

    expect(toast.success).toHaveBeenCalledWith('cancelled');
    expect(handleNotificationsRefresh).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'saving' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Alex Therapist')).toBeInTheDocument();

    await act(async () => refreshed.resolve([]));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('empty')).toBeInTheDocument();
  });

  test('keeps the dialog open when the appointment cannot be cancelled', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(Response.json({ error: 'Failed' }, { status: 500 })),
    );
    renderCustomerAppointments();

    await user.click(screen.getByRole('button', { name: 'cancel' }));
    await user.click(screen.getByRole('button', { name: 'confirmCancel' }));

    expect(
      await screen.findByRole('button', { name: 'confirmCancel' }),
    ).toBeEnabled();
    expect(toast.error).toHaveBeenCalledWith('changeError');
    expect(mockRefresh).not.toHaveBeenCalled();
  });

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
    renderCustomerAppointments(Promise.resolve([]));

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
    renderCustomerAppointments(Promise.resolve(rescheduledAppointments));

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
    expect(await screen.findByRole('article')).toHaveTextContent('10:00');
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

        currentSlots = [{ ...slots[0], hour: 14 }];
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
