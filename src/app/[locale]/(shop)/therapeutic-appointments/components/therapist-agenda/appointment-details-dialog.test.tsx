import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import en from '@/messages/en.json';

import { AppointmentDetailsDialog } from './appointment-details-dialog';

const openDialog = () => {
  const onOpenChange = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AppointmentDetailsDialog
        appointment={{
          appointmentDate: '2027-01-04',
          hour: 9,
          status: 'BOOKED',
          customerName: 'Casey Customer',
          customerEmail: 'casey@example.com',
        }}
        open
        onOpenChange={onOpenChange}
      />
    </NextIntlClientProvider>,
  );
  return { onOpenChange, user: userEvent.setup() };
};

afterEach(() => {
  cleanup();
});

describe('AppointmentDetailsDialog', () => {
  test('tells the therapist who comes and when', () => {
    openDialog();

    expect(
      screen.getByRole('dialog', { name: 'Appointment details' }),
    ).toHaveAccessibleDescription(
      'These details are only visible to you as the therapist.',
    );
    expect(
      screen.getAllByRole('definition').map(({ textContent }) => textContent),
    ).toEqual([
      'Monday, January 4, 2027',
      '09:00',
      'Casey Customer',
      'casey@example.com',
    ]);
  });

  test.each([
    {
      way: 'the button',
      close: (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole('button', { name: 'Close' })),
    },
    {
      way: 'the Escape key',
      close: (user: ReturnType<typeof userEvent.setup>) =>
        user.keyboard('{Escape}'),
    },
  ])('closes with $way', async ({ close }) => {
    const { onOpenChange, user } = openDialog();

    await close(user);

    expect(onOpenChange).toHaveBeenCalledOnce();
    expect(onOpenChange.mock.calls[0][0]).toBe(false);
  });
});
