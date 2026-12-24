import { describe, expect, test } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
} from '@/features/appointments/dates';
import type { UserRole } from '@/features/auth/types';

import { isPendingNotification } from './pending';
import type { Notification } from './types';

const tomorrow = addCalendarDays(getCurrentDateInFlorida(), 1);
const yesterday = addCalendarDays(getCurrentDateInFlorida(), -1);

const buildAppointment = (
  overrides: Partial<Extract<Notification, { type: 'APPOINTMENT' }>>,
): Notification => ({
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: tomorrow,
  hour: 9,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Casey Customer',
  priceCents: null,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
  ...overrides,
});

const buildRequest = (status: 'REQUESTED' | 'APPROVED'): Notification => ({
  id: 'return-1',
  type: 'RETURN_REQUEST',
  orderId: 'order-1',
  requestType: 'RETURN',
  items: [],
  status,
  reason: 'Damaged',
  refundCents: null,
  createdAt: '2026-12-12T12:00:00.000Z',
  customerName: null,
  customerEmail: 'casey@example.com',
});

describe('isPendingNotification', () => {
  test.each<[string, Notification, UserRole, boolean]>([
    ['a new booking', buildAppointment({}), 'THERAPIST', true],
    ['their own booking', buildAppointment({}), 'USER', false],
    [
      'a read booking',
      buildAppointment({ isUnread: false }),
      'THERAPIST',
      false,
    ],
    ['a reminder', buildAppointment({ event: 'REMINDER' }), 'USER', true],
    [
      'a reminder of a past appointment',
      buildAppointment({ event: 'REMINDER', appointmentDate: yesterday }),
      'USER',
      false,
    ],
    ['a request to review', buildRequest('REQUESTED'), 'EMPLOYEE', true],
    ['a request to review', buildRequest('REQUESTED'), 'USER', false],
    ['a reviewed request', buildRequest('APPROVED'), 'USER', true],
  ])('%s: %o for %s is %s', (_name, notification, role, isPending) => {
    expect(isPendingNotification(notification, role)).toBe(isPending);
  });
});
