import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { BookingDialog } from './booking-dialog';

const { mockFetch } = vi.hoisted(() => ({ mockFetch: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const slot = {
  therapistId: 'therapist-1',
  appointmentDate: '2027-01-04',
  hour: 9,
};

const openDialog = (
  props: Partial<React.ComponentProps<typeof BookingDialog>> = {},
) => {
  const handlers = {
    onOpenChange: vi.fn(),
    onBooked: vi.fn(),
    onSlotTaken: vi.fn(),
  };
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <BookingDialog
        slot={slot}
        open
        therapistName="Alex Therapist"
        customerName="Casey Customer"
        customerEmail="casey@example.com"
        isUnavailable={false}
        {...handlers}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { ...handlers, user: userEvent.setup() };
};

const confirm = () =>
  screen.getByRole('button', { name: 'Confirm appointment' });

describe('BookingDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('shows what the customer is about to book and how it is paid', () => {
    openDialog();

    const dialog = screen.getByRole('dialog', {
      name: 'Confirm your appointment',
    });
    expect(dialog).toHaveAccessibleDescription(
      'Review your appointment with Alex Therapist.',
    );
    for (const text of [
      'Monday, January 4, 2027',
      '09:00',
      'Casey Customer',
      'casey@example.com',
      'Appointment fee: $50.00 USD',
      'Pay in cash at the appointment. No online payment is needed.',
    ]) {
      expect(screen.getByText(text)).toBeVisible();
    }
  });

  test('stays hidden until the customer chooses an hour', () => {
    openDialog({ open: false });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('books the hour and updates the notices', async () => {
    const confirmation = {
      appointmentDate: '2027-01-04',
      hour: 9,
      priceCents: 5_000,
      status: 'BOOKED',
    };
    mockFetch.mockResolvedValue(Response.json(confirmation, { status: 201 }));
    const handleNotificationsRefresh = vi.fn();
    window.addEventListener(
      'notifications:refresh',
      handleNotificationsRefresh,
      { once: true },
    );
    const { onBooked, onSlotTaken, user } = openDialog();

    await user.click(confirm());

    await waitFor(() => expect(onBooked).toHaveBeenCalledWith(confirmation));
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/therapeutic-appointments/bookings?locale=en',
      expect.objectContaining({ method: 'POST', body: JSON.stringify(slot) }),
    );
    expect(toast.success).toHaveBeenCalledWith(
      'Your appointment has been confirmed.',
    );
    expect(handleNotificationsRefresh).toHaveBeenCalledOnce();
    expect(onSlotTaken).not.toHaveBeenCalled();
  });

  test.each([
    {
      errorCode: 'AppointmentSlotUnavailableError',
      message: 'This time was just booked or is no longer available.',
      slotTakenCalls: 1,
    },
    {
      errorCode: 'TooManyAppointmentsError',
      message:
        'You already have 3 upcoming appointments. Attend or cancel one before you book another.',
      slotTakenCalls: 0,
    },
    {
      errorCode: 'TooManyRequestsError',
      message:
        'You changed your appointments too many times today. Please try again tomorrow or contact us.',
      slotTakenCalls: 0,
    },
    {
      errorCode: undefined,
      message: 'Could not book this appointment. Please try again.',
      slotTakenCalls: 0,
    },
  ])(
    'explains the answer $errorCode',
    async ({ errorCode, message, slotTakenCalls }) => {
      mockFetch.mockResolvedValue(
        Response.json({ error: 'x', errorCode }, { status: 409 }),
      );
      const { onBooked, onSlotTaken, user } = openDialog();

      await user.click(confirm());

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
      expect(onSlotTaken).toHaveBeenCalledTimes(slotTakenCalls);
      expect(onBooked).not.toHaveBeenCalled();
      await waitFor(() => expect(confirm()).toBeEnabled());
    },
  );

  test('lets the customer try again when there is no connection', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const { onBooked, user } = openDialog();

    await user.click(confirm());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Could not book this appointment. Please try again.',
      ),
    );
    await waitFor(() => expect(confirm()).toBeEnabled());
    expect(onBooked).not.toHaveBeenCalled();
  });

  test('cannot be closed or sent twice while it is booking', async () => {
    const response = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(response.promise);
    const { onOpenChange, onBooked, user } = openDialog();

    await user.click(confirm());

    expect(
      await screen.findByRole('button', { name: 'Confirming' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onOpenChange).not.toHaveBeenCalled();

    response.resolve(Response.json({}, { status: 201 }));
    await waitFor(() => expect(onBooked).toHaveBeenCalledOnce());
  });

  test('does not book an hour that stopped being free', () => {
    openDialog({ isUnavailable: true });

    expect(confirm()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  test('books nothing when the customer leaves', async () => {
    const { onOpenChange, user } = openDialog();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
