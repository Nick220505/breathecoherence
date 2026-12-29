import { describe, expect, test } from 'vitest';

import {
  getInitialWeekStart,
  getLastBookableDate,
  isBookableHour,
  isFutureAppointment,
} from './dates';

describe('Appointment date helpers', () => {
  test.each([
    ['today, before the hour', '2027-01-04', 11, true],
    ['today, after the hour', '2027-01-04', 9, false],
    ['the last day that can be booked', '2027-03-05', 9, true],
    ['the next working day', '2027-03-08', 9, false],
    ['a Saturday', '2027-01-09', 9, false],
  ])('knows whether %s can be booked', (_day, date, hour, expected) => {
    const now = new Date('2027-01-04T15:00:00.000Z');

    expect(getLastBookableDate(now)).toBe('2027-03-05');
    expect(isBookableHour(date, hour, now)).toBe(expected);
  });

  test.each([
    ['during the week', '2027-01-06T15:00:00.000Z', '2027-01-04'],
    [
      'on Friday before the last hour',
      '2027-01-08T20:30:00.000Z',
      '2027-01-04',
    ],
    ['on Friday after the last hour', '2027-01-08T21:30:00.000Z', '2027-01-11'],
    ['on Saturday', '2027-01-09T15:00:00.000Z', '2027-01-11'],
    ['on Sunday', '2027-01-10T15:00:00.000Z', '2027-01-11'],
  ])(
    'opens the first week that still has working hours %s',
    (_description, now, expectedWeekStart) => {
      expect(getInitialWeekStart(new Date(now))).toBe(expectedWeekStart);
    },
  );

  test('compares appointment time using Florida local time', () => {
    const now = new Date('2027-01-04T13:30:00.000Z');

    expect(isFutureAppointment('2027-01-04', 9, now)).toBe(true);
    expect(isFutureAppointment('2027-01-04', 8, now)).toBe(false);
  });
});
