import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { getLastBookableDate } from '@/features/appointments/dates';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
} from '@/lib/calendar';
import en from '@/messages/en.json';

import { RescheduleAppointmentDialog } from './reschedule-appointment-dialog';

const { mockFetch, mockRefresh } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const appointmentDate = addCalendarDays(getCurrentWeekStart(), 7);
const getSlot = (
  hour: number,
  status: ScheduledAppointmentSlot['status'] = 'AVAILABLE',
): ScheduledAppointmentSlot => ({
  therapistId: 'therapist-1',
  appointmentDate,
  hour,
  status,
});

const openDialog = () => {
  const onClose = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <RescheduleAppointmentDialog
        appointment={{
          id: 'appointment-1',
          therapistId: 'therapist-1',
          therapistName: 'Alex Therapist',
          appointmentDate,
          hour: 9,
          status: 'BOOKED',
        }}
        isOpen
        onClose={onClose}
      />
    </NextIntlClientProvider>,
  );
  return { onClose, user: userEvent.setup() };
};

const confirm = () => screen.getByRole('button', { name: 'Confirm new time' });

describe('RescheduleAppointmentDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockImplementation(async () =>
      Response.json([getSlot(9, 'BOOKED'), getSlot(10), getSlot(11)]),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('offers only the dates that can be booked', async () => {
    openDialog();

    const date = screen.getByLabelText('Date');
    expect(date).toHaveValue(appointmentDate);
    expect(date).toHaveAttribute('min', getCurrentDateInFlorida());
    expect(date).toHaveAttribute('max', getLastBookableDate());
    expect(
      await screen.findByRole('option', { name: '10:00' }),
    ).toBeInTheDocument();
  });

  test('waits for the free hours before it lets the customer choose', async () => {
    const response = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(response.promise);
    openDialog();

    expect(screen.getByText('Checking availability')).toBeVisible();
    expect(screen.getByLabelText('Available time')).toBeDisabled();
    expect(confirm()).toBeDisabled();

    response.resolve(Response.json([getSlot(10)]));

    await waitFor(() =>
      expect(screen.getByLabelText('Available time')).toBeEnabled(),
    );
    expect(screen.queryByText('Checking availability')).not.toBeInTheDocument();
    expect(confirm()).toBeDisabled();
  });

  test('says when the day has no free hours', async () => {
    mockFetch.mockImplementation(async () =>
      Response.json([getSlot(9, 'BOOKED'), getSlot(10, 'BLOCKED')]),
    );
    openDialog();

    expect(
      await screen.findByText('No available times for this date.', {
        selector: 'p',
      }),
    ).toBeVisible();
    expect(screen.getByLabelText('Available time')).toBeDisabled();
    expect(confirm()).toBeDisabled();
  });

  test('says when the free hours cannot be loaded and asks again for another date', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch.mockResolvedValueOnce(
      Response.json({ error: 'x' }, { status: 500 }),
    );
    openDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not check availability. Try again.',
    );
    expect(confirm()).toBeDisabled();

    const nextDate = addCalendarDays(appointmentDate, 1);
    mockFetch.mockImplementation(async () =>
      Response.json([{ ...getSlot(14), appointmentDate: nextDate }]),
    );
    fireEvent.change(screen.getByLabelText('Date'), {
      target: { value: nextDate },
    });

    expect(
      await screen.findByRole('option', { name: '14:00' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('saves the chosen hour and closes', async () => {
    const { onClose, user } = openDialog();
    await screen.findByRole('option', { name: '11:00' });
    mockFetch.mockResolvedValue(Response.json({ action: 'RESCHEDULED' }));

    await user.selectOptions(screen.getByLabelText('Available time'), '11:00');
    await user.click(confirm());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(mockFetch).toHaveBeenLastCalledWith(
      '/api/therapeutic-appointments/bookings/appointment-1?locale=en',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          action: 'reschedule',
          appointmentDate,
          hour: 11,
        }),
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Appointment rescheduled.');
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  test('cannot be closed while it is saving and stays open when it fails', async () => {
    const { onClose, user } = openDialog();
    await screen.findByRole('option', { name: '10:00' });
    const response = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(response.promise);

    await user.selectOptions(screen.getByLabelText('Available time'), '10:00');
    await user.click(confirm());
    expect(
      await screen.findByRole('button', { name: 'Saving' }),
    ).toBeDisabled();
    await user.keyboard('{Escape}');
    response.resolve(Response.json({ error: 'x' }, { status: 500 }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not update the appointment. Please try again.',
      ),
    );
    await waitFor(() => expect(confirm()).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
  });

  test('keeps the appointment when the customer leaves', async () => {
    const { onClose, user } = openDialog();
    await screen.findByRole('option', { name: '10:00' });

    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledOnce();
    expect(mockFetch).toHaveBeenCalledOnce();
  });
});
