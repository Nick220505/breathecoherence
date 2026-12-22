import { describe, expect, test } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
  getDayOfWeek,
  isFutureAppointment,
} from './dates';

describe('Appointment date helpers', () => {
  test('calculates the current week in Florida time', () => {
    expect(getCurrentWeekStart(new Date('2026-12-13T04:30:00.000Z'))).toBe(
      '2026-12-07',
    );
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
