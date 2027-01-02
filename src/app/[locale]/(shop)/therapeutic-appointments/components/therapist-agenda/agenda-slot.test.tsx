import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { TherapistAppointmentDetails } from '@/features/appointments/types';
import en from '@/messages/en.json';

import { AgendaSlot } from './agenda-slot';

const appointment: TherapistAppointmentDetails = {
  appointmentDate: '2027-01-04',
  hour: 9,
  status: 'BOOKED',
  customerName: 'Casey Customer',
  customerEmail: 'casey@example.com',
};

const renderSlot = (
  props: Partial<React.ComponentProps<typeof AgendaSlot>>,
) => {
  const onAppointmentSelect = vi.fn();
  const onHourSelect = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AgendaSlot
        date="2027-01-04"
        hour={9}
        status={undefined}
        appointment={undefined}
        isDayView={false}
        onAppointmentSelect={onAppointmentSelect}
        onHourSelect={onHourSelect}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { onAppointmentSelect, onHourSelect, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
});

describe('AgendaSlot', () => {
  test('opens the appointment of the hour', async () => {
    const { onAppointmentSelect, onHourSelect, user } = renderSlot({
      status: 'BOOKED',
      appointment,
    });

    await user.click(
      screen.getByRole('button', { name: 'Monday 09:00, Casey Customer' }),
    );

    expect(onAppointmentSelect).toHaveBeenCalledWith(appointment);
    expect(onHourSelect).not.toHaveBeenCalled();
    expect(screen.queryByText('casey@example.com')).not.toBeInTheDocument();
  });

  test('has room for the email in the day view', () => {
    renderSlot({ status: 'BOOKED', appointment, isDayView: true });

    expect(screen.getByText('casey@example.com')).toBeVisible();
  });

  test.each([
    { status: 'BLOCKED' as const, name: 'Monday 09:00, Blocked', value: true },
    {
      status: 'AVAILABLE' as const,
      name: 'Monday 09:00, Available',
      value: false,
    },
  ])(
    'lets the therapist change an hour that is $status',
    async ({ status, name, value }) => {
      const { onHourSelect, user } = renderSlot({ status });

      await user.click(screen.getByRole('button', { name }));

      expect(onHourSelect).toHaveBeenCalledExactlyOnceWith(value);
    },
  );

  test('offers nothing to do outside the working hours', () => {
    renderSlot({});

    expect(screen.getByText('Unavailable')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
