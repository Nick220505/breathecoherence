import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { CustomerAppointment } from '@/features/appointments/types';
import es from '@/messages/es.json';

import { AppointmentCard } from './appointment-card';

const appointment: CustomerAppointment = {
  id: 'appointment-1',
  therapistId: 'therapist-1',
  therapistName: 'Alex Therapist',
  appointmentDate: '2027-01-05',
  hour: 9,
  status: 'BOOKED',
};

afterEach(() => {
  cleanup();
});

describe('AppointmentCard', () => {
  test('says with whom and when, in the language of the page', () => {
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <AppointmentCard
          appointment={appointment}
          onReschedule={vi.fn()}
          onCancel={vi.fn()}
        />
      </NextIntlClientProvider>,
    );

    expect(
      screen.getByRole('heading', { name: 'Alex Therapist' }),
    ).toBeVisible();
    expect(screen.getByText('5 ene 2027 · 09:00')).toBeVisible();
  });

  test('keeps the change and the cancellation apart', async () => {
    const user = userEvent.setup();
    const onReschedule = vi.fn();
    const onCancel = vi.fn();
    render(
      <NextIntlClientProvider locale="es" messages={es}>
        <AppointmentCard
          appointment={appointment}
          onReschedule={onReschedule}
          onCancel={onCancel}
        />
      </NextIntlClientProvider>,
    );

    await user.click(
      screen.getByRole('button', { name: es.AppointmentCard.reschedule }),
    );
    expect(onReschedule).toHaveBeenCalledOnce();
    expect(onCancel).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('button', { name: es.AppointmentCard.cancel }),
    );
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onReschedule).toHaveBeenCalledOnce();
  });
});
