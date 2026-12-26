import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { AppointmentNotification } from '@/features/appointments/types';
import en from '@/messages/en.json';

import { AppointmentNotice } from './appointment-notice';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    onClick,
  }: {
    href: string | { pathname: string; hash: string };
    children: React.ReactNode;
    onClick: () => void;
  }) => (
    <a
      href={typeof href === 'string' ? href : `${href.pathname}#${href.hash}`}
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  ),
}));

const notification: AppointmentNotification = {
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const onNavigate = vi.fn();

const renderNotice = ({
  changes = {},
  isCustomer = true,
  isNew = false,
}: {
  changes?: Partial<AppointmentNotification>;
  isCustomer?: boolean;
  isNew?: boolean;
} = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AppointmentNotice
        notification={{ ...notification, ...changes }}
        isCustomer={isCustomer}
        isNew={isNew}
        onNavigate={onNavigate}
      />
    </NextIntlClientProvider>,
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AppointmentNotice', () => {
  test('shows what happened, the day and hour, and when the notice was sent', () => {
    renderNotice();

    expect(
      screen.getByText('Appointment with Alex Therapist was booked.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Jan 5, 2027 · 10:00$/)).toBeInTheDocument();
    expect(
      screen.getByText(/^Notice from Dec 12, 2026, 7:00/),
    ).toBeInTheDocument();
  });

  test('takes the customer to the appointments of the account and closes the panel', async () => {
    const user = userEvent.setup();
    renderNotice();

    const link = screen.getByRole('link', { name: 'View appointments' });
    expect(link).toHaveAttribute('href', '/account#appointments');

    await user.click(link);
    expect(onNavigate).toHaveBeenCalledOnce();
  });

  test('takes the therapist to the schedule', () => {
    renderNotice({ isCustomer: false });

    expect(
      screen.getByRole('link', { name: 'View appointments' }),
    ).toHaveAttribute('href', '/therapeutic-appointments');
  });

  test('tells only the customer how much to pay in cash', () => {
    const payment =
      'Appointment fee: $50.00 USD. Pay in cash at the appointment.';

    renderNotice();
    expect(screen.getByText(payment)).toBeInTheDocument();
    cleanup();

    renderNotice({ isCustomer: false });
    expect(screen.queryByText(payment)).not.toBeInTheDocument();
  });

  test('does not mention a payment when the appointment has no price', () => {
    renderNotice({ changes: { priceCents: null } });

    expect(screen.queryByText(/Appointment fee/)).not.toBeInTheDocument();
  });

  test('marks the notices that were not seen yet', () => {
    renderNotice();
    expect(screen.queryByText('New')).not.toBeInTheDocument();
    cleanup();

    renderNotice({ isNew: true });
    expect(screen.getByText('New')).toBeInTheDocument();
  });

  test('shows the previous day and hour of a rescheduled appointment', () => {
    renderNotice({
      changes: {
        event: 'RESCHEDULED',
        previousAppointmentDate: '2027-01-04',
        previousHour: 9,
      },
    });

    expect(
      screen.getByText(/^Previously: Jan 4, 2027 at 09:00$/),
    ).toBeInTheDocument();
  });
});
