import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { CancelAppointmentDialog } from './cancel-appointment-dialog';

const { mockFetch, mockRefresh } = vi.hoisted(() => ({
  mockFetch: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));

const openDialog = (isOpen = true) => {
  const onClose = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CancelAppointmentDialog
        appointment={{
          id: 'appointment-1',
          therapistId: 'therapist-1',
          therapistName: 'Alex Therapist',
          appointmentDate: '2027-01-05',
          hour: 9,
          status: 'BOOKED',
        }}
        isOpen={isOpen}
        onClose={onClose}
      />
    </NextIntlClientProvider>,
  );
  return { onClose, user: userEvent.setup() };
};

const confirm = () => screen.getByRole('button', { name: /^Confirm/ });

describe('CancelAppointmentDialog', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  test('asks before it cancels', () => {
    openDialog();

    expect(
      screen.getByRole('dialog', { name: 'Cancel appointment' }),
    ).toHaveAccessibleDescription(
      'Are you sure you want to cancel this appointment?',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('stays hidden until it is needed', () => {
    openDialog(false);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test.each(['Keep appointment', 'Close'])(
    'changes nothing when the customer chooses "%s"',
    async (button) => {
      const { onClose, user } = openDialog();

      await user.click(screen.getByRole('button', { name: button }));

      expect(onClose).toHaveBeenCalledOnce();
      expect(mockFetch).not.toHaveBeenCalled();
    },
  );

  test('cancels the appointment and closes', async () => {
    mockFetch.mockResolvedValue(Response.json({ action: 'CANCELLED' }));
    const { onClose, user } = openDialog();

    await user.click(confirm());

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(mockFetch).toHaveBeenCalledExactlyOnceWith(
      '/api/therapeutic-appointments/bookings/appointment-1?locale=en',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ action: 'cancel' }),
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Appointment cancelled.');
    expect(mockRefresh).toHaveBeenCalledOnce();
  });

  test('cannot be closed or sent twice while it is saving', async () => {
    const response = Promise.withResolvers<Response>();
    mockFetch.mockReturnValue(response.promise);
    const { onClose, user } = openDialog();

    await user.click(confirm());

    expect(
      await screen.findByRole('button', { name: 'Saving' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Keep appointment' }),
    ).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();

    response.resolve(Response.json({ action: 'CANCELLED' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });

  test.each([
    {
      problem: 'the appointment already changed',
      answer: () =>
        Promise.resolve(
          Response.json(
            { error: 'x', errorCode: 'AppointmentSlotUnavailableError' },
            { status: 409 },
          ),
        ),
      message: en.CancelAppointmentDialog.slotUnavailable,
    },
    {
      problem: 'the server fails',
      answer: () =>
        Promise.resolve(Response.json({ error: 'x' }, { status: 500 })),
      message: en.CancelAppointmentDialog.changeError,
    },
    {
      problem: 'there is no connection',
      answer: () => Promise.reject(new TypeError('Failed to fetch')),
      message: en.CancelAppointmentDialog.changeError,
    },
  ])('stays open to try again when $problem', async ({ answer, message }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetch.mockImplementation(answer);
    const { onClose, user } = openDialog();

    await user.click(confirm());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    await waitFor(() => expect(confirm()).toBeEnabled());
    expect(onClose).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
