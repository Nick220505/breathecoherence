import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';

import { NotificationBell } from './notification-bell';

const mockUseSession = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth-client', () => ({
  authClient: { useSession: mockUseSession },
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en-US',
  useTranslations: () =>
    Object.assign(
      (key: string, values?: Record<string, string>) =>
        values ? `${key}:${Object.values(values).join(',')}` : key,
      { has: () => true },
    ),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const appointmentNotification = {
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'RESCHEDULED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: '2027-01-04',
  previousHour: 9,
  counterpartyName: 'Alex Therapist',
  priceCents: 5_000,
  createdAt: '2026-12-12T12:00:00.000Z',
};

beforeEach(() => {
  mockUseSession.mockReturnValue({
    data: { user: { id: 'customer-1', role: 'USER' } },
  });
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json([appointmentNotification])),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('NotificationBell', () => {
  test('shows appointment reschedule notifications in the panel', async () => {
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications'),
    );
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(
      await screen.findByText('appointmentEvent.rescheduled:Alex Therapist'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('appointmentRescheduledFrom:Jan 4, 2027,09:00'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'viewAppointments' }),
    ).toHaveAttribute('href', '/therapeutic-appointments');
  });

  test('shows a badge and panel entry for an upcoming appointment reminder', async () => {
    const reminderNotification = {
      ...appointmentNotification,
      id: 'appointment-reminder-1',
      event: 'REMINDER',
      appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
      previousAppointmentDate: null,
      previousHour: null,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json([reminderNotification])),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications'),
    );
    expect(screen.getByText('1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'open' }));
    expect(
      await screen.findByText('appointmentEvent.reminder:Alex Therapist,10:00'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('appointmentCashPayment:$50.00 USD'),
    ).toBeInTheDocument();
  });

  test('shows the customer name and time to the therapist for a reminder', async () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: 'therapist-1', role: 'THERAPIST' } },
    });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json([
          {
            ...appointmentNotification,
            id: 'therapist-reminder-1',
            event: 'REMINDER',
            appointmentDate: addCalendarDays(getCurrentDateInFlorida(), 1),
            hour: 9,
            counterpartyName: 'Casey Customer',
            previousAppointmentDate: null,
            previousHour: null,
            priceCents: null,
          },
        ]),
      ),
    );
    const user = userEvent.setup();
    render(<NotificationBell />);

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/notifications'),
    );
    await user.click(screen.getByRole('button', { name: 'open' }));

    expect(
      await screen.findByText('appointmentEvent.reminder:Casey Customer,09:00'),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('appointmentCashPayment:$50.00 USD'),
    ).not.toBeInTheDocument();
  });

  test.each([
    {
      role: 'USER',
      id: 'customer-1',
      counterpartyName: 'Alex Therapist',
      priceCents: 5_000,
      event: 'BOOKED',
      expectedPrice: true,
    },
    {
      role: 'THERAPIST',
      id: 'therapist-1',
      counterpartyName: 'Casey Customer',
      priceCents: 5_000,
      event: 'BOOKED',
      expectedPrice: false,
    },
    {
      role: 'USER',
      id: 'customer-1',
      counterpartyName: 'Alex Therapist',
      priceCents: null,
      event: 'CANCELLED',
      expectedPrice: false,
    },
    {
      role: 'THERAPIST',
      id: 'therapist-1',
      counterpartyName: 'Casey Customer',
      priceCents: null,
      event: 'CANCELLED',
      expectedPrice: false,
    },
  ])(
    'HU4.8 displays $event appointment notifications for $role',
    async ({
      role,
      id,
      counterpartyName,
      priceCents,
      event,
      expectedPrice,
    }) => {
      const user = userEvent.setup();
      mockUseSession.mockReturnValue({
        data: { user: { id, role } },
      });
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          Response.json([
            {
              ...appointmentNotification,
              event,
              counterpartyName,
              priceCents,
            },
          ]),
        ),
      );
      render(<NotificationBell />);

      await waitFor(() =>
        expect(fetch).toHaveBeenCalledWith('/api/notifications'),
      );
      await user.click(screen.getByRole('button', { name: 'open' }));

      expect(
        await screen.findByText(
          `appointmentEvent.${event.toLowerCase()}:${counterpartyName}`,
        ),
      ).toBeInTheDocument();
      if (expectedPrice) {
        expect(
          screen.getByText('appointmentCashPayment:$50.00 USD'),
        ).toBeInTheDocument();
      } else {
        expect(
          screen.queryByText('appointmentCashPayment:$50.00 USD'),
        ).not.toBeInTheDocument();
      }
    },
  );
});
