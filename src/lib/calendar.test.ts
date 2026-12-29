import { describe, expect, test } from 'vitest';

import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getCurrentWeekStart,
  getDayOfWeek,
  getMonthEnd,
  getMonthStart,
  getWeekStart,
} from './calendar';

describe('Calendar helpers', () => {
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
});
