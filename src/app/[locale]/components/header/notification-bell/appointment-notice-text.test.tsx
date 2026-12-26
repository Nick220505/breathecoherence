import { cleanup, render } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { AppointmentNotification } from '@/features/appointments/types';
import en from '@/messages/en.json';

import { AppointmentNoticeText } from './appointment-notice-text';

const notification: AppointmentNotification = {
  id: 'appointment-event-1',
  type: 'APPOINTMENT',
  event: 'BOOKED',
  appointmentDate: '2027-01-05',
  hour: 14,
  previousAppointmentDate: null,
  previousHour: null,
  counterpartyName: 'Alex Therapist',
  priceCents: null,
  isUnread: true,
  createdAt: '2026-12-12T12:00:00.000Z',
};

const renderText = (changes: Partial<AppointmentNotification>) =>
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AppointmentNoticeText notification={{ ...notification, ...changes }} />
    </NextIntlClientProvider>,
  ).container;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-05T03:00:00.000Z') });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('AppointmentNoticeText', () => {
  test.each([
    ['BOOKED', 'Appointment with Alex Therapist was booked.'],
    ['CANCELLED', 'Appointment with Alex Therapist was cancelled.'],
    ['RESCHEDULED', 'Appointment with Alex Therapist was rescheduled.'],
  ] as const)('says what happened for %s', (event, text) => {
    expect(renderText({ event })).toHaveTextContent(text);
  });

  test.each([
    [
      '2027-01-04',
      /^You have an appointment with Alex Therapist today at 14:00\.$/,
    ],
    [
      '2027-01-05',
      /^You have an appointment with Alex Therapist tomorrow at 14:00\.$/,
    ],
    [
      '2027-01-06',
      /^Reminder of your appointment with Alex Therapist at 14:00\.$/,
    ],
  ])(
    'counts the days of a reminder for %s with the date in Florida',
    (appointmentDate, text) => {
      expect(
        renderText({ event: 'REMINDER', appointmentDate }),
      ).toHaveTextContent(text);
    },
  );
});
