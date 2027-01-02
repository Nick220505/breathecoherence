import { cleanup, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import type { Notification } from '@/features/notifications/types';
import en from '@/messages/en.json';

import { NotificationList } from './notification-list';

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="#details">{children}</a>
  ),
}));

const buildAppointment = (id: string, person: string): Notification => ({
  id,
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 10,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: person,
  priceCents: null,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
});

const notifications = [
  buildAppointment('appointment-1', 'Alex'),
  buildAppointment('appointment-2', 'Blake'),
];

const renderList = ({
  items = notifications,
  newNoticeIds = [],
  hasLoadError = false,
}: {
  items?: Notification[];
  newNoticeIds?: string[];
  hasLoadError?: boolean;
} = {}) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <NotificationList
        notifications={items}
        role="USER"
        newNoticeIds={newNoticeIds}
        hasLoadError={hasLoadError}
        onNavigate={vi.fn()}
        onDismissAlert={vi.fn()}
        onResolve={vi.fn()}
      />
    </NextIntlClientProvider>,
  );

afterEach(cleanup);

describe('NotificationList', () => {
  test('shows the notifications in the order they arrive', () => {
    renderList();

    const [first, second, ...others] = screen.getAllByRole('article');
    expect(first).toHaveTextContent('Appointment with Alex was booked.');
    expect(second).toHaveTextContent('Appointment with Blake was booked.');
    expect(others).toEqual([]);
  });

  test('marks only the notifications that are new', () => {
    renderList({ newNoticeIds: ['appointment-2'] });

    const [first, second] = screen.getAllByRole('article');
    expect(within(first).queryByText('New')).not.toBeInTheDocument();
    expect(within(second).getByText('New')).toBeInTheDocument();
  });

  test('says when there is nothing to show', () => {
    renderList({ items: [] });

    expect(screen.getByText('You have no notifications.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('does not claim the list is empty when it could not be loaded', () => {
    renderList({ items: [], hasLoadError: true });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Notifications could not be loaded.',
    );
    expect(
      screen.queryByText('You have no notifications.'),
    ).not.toBeInTheDocument();
  });

  test('keeps the notifications it had when a refresh fails', () => {
    renderList({ hasLoadError: true });

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });
});
