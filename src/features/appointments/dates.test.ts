import { describe, expect, test } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
  getDayOfWeek,
  getInitialWeekStart,
  getLastBookableDate,
  getMonthEnd,
  getMonthStart,
  getWeekStart,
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
    ['2026-12-23', 0, '2026-12-01', '2026-12-31'],
    ['2026-12-23', 1, '2027-01-01', '2027-01-31'],
    ['2028-03-31', -1, '2028-02-01', '2028-02-29'],
    ['2026-01-15', -11, '2025-02-01', '2025-02-28'],
  ])(
    'finds the limits of the month of %s moved by %i months',
    (date, monthOffset, monthStart, monthEnd) => {
      expect(getMonthStart(date, monthOffset)).toBe(monthStart);
      expect(getMonthEnd(date, monthOffset)).toBe(monthEnd);
    },
  );

  test('calculates the current week in Florida time', () => {
    expect(getCurrentWeekStart(new Date('2026-12-13T04:30:00.000Z'))).toBe(
      '2026-12-07',
    );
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

  test.each([
    ['2027-01-04', '2027-01-04'],
    ['2027-01-08', '2027-01-04'],
    ['2027-01-10', '2027-01-04'],
  ])('finds the Monday of the week of %s', (date, expectedWeekStart) => {
    expect(getWeekStart(date)).toBe(expectedWeekStart);
  });

  test('returns the current calendar date in Florida time', () => {
    expect(getCurrentDateInFlorida(new Date('2026-12-13T04:30:00.000Z'))).toBe(
      '2026-12-12',
    );
  });

  test('adds calendar days without changing the date across month boundaries', () => {
    expect(addCalendarDays('2027-01-30', 5)).toBe('2027-02-04');
  });

  test('returns the ISO weekday for a calendar date', () => {
    expect(getDayOfWeek('2027-01-04')).toBe(1);
    expect(getDayOfWeek('2027-01-10')).toBe(0);
  });

  test('compares appointment time using Florida local time', () => {
    const now = new Date('2027-01-04T13:30:00.000Z');

    expect(isFutureAppointment('2027-01-04', 9, now)).toBe(true);
    expect(isFutureAppointment('2027-01-04', 8, now)).toBe(false);
  });
});
