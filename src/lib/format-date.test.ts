import { describe, expect, test } from 'vitest';

import {
  formatCalendarDate,
  formatDate,
  formatMonth,
  formatShortDay,
  formatWeekday,
} from './format-date';

const normalize = (text: string) => text.replace(/\s/g, ' ');

describe('formatCalendarDate', () => {
  test.each([
    ['en', 'Jan 6, 2027'],
    ['es', '6 ene 2027'],
  ])('keeps the day in %s', (locale, expectedDate) => {
    expect(normalize(formatCalendarDate('2027-01-06', locale))).toBe(
      expectedDate,
    );
  });
});

describe('formatCalendarDate styles', () => {
  test.each([
    ['en', 'long', 'January 6, 2027'],
    ['es', 'long', '6 de enero de 2027'],
    ['en', 'full', 'Wednesday, January 6, 2027'],
    ['es', 'full', 'miércoles, 6 de enero de 2027'],
  ] as const)(
    'writes the date in %s with the %s style',
    (locale, style, expectedDate) => {
      expect(normalize(formatCalendarDate('2027-01-06', locale, style))).toBe(
        expectedDate,
      );
    },
  );
});

describe('formatMonth', () => {
  test.each([
    ['en', 'long', 'December 2026'],
    ['es', 'long', 'diciembre de 2026'],
    ['en', 'short', 'Dec 26'],
    ['es', 'short', 'dic 26'],
  ] as const)(
    'writes the month in %s with the %s style',
    (locale, style, expectedMonth) => {
      expect(normalize(formatMonth('2026-12', locale, style))).toBe(
        expectedMonth,
      );
    },
  );
});

describe('formatShortDay', () => {
  test.each([
    ['en', 'Jan 6'],
    ['es', '6 ene'],
  ])('writes the day and the month in %s', (locale, expectedDay) => {
    expect(normalize(formatShortDay('2027-01-06', locale))).toBe(expectedDay);
  });
});

describe('formatWeekday', () => {
  test.each([
    ['en', 'Wednesday'],
    ['es', 'miércoles'],
  ])('names the day in %s', (locale, expectedDay) => {
    expect(formatWeekday('2027-01-06', locale)).toBe(expectedDay);
  });
});

describe('formatDate', () => {
  test('formats date and time by default', () => {
    expect(normalize(formatDate('2024-01-15T15:30:00Z', 'en'))).toBe(
      'Jan 15, 2024, 10:30 AM',
    );
  });

  test('renders the timestamp in the display time zone', () => {
    expect(normalize(formatDate('2024-01-15T03:00:00Z', 'en'))).toBe(
      'Jan 14, 2024, 10:00 PM',
    );
  });

  test('formats date only when time is disabled', () => {
    expect(
      normalize(formatDate('2024-01-15T15:30:00Z', 'en', { withTime: false })),
    ).toBe('Jan 15, 2024');
  });

  test('accepts a Date, an ISO string and a timestamp with identical output', () => {
    const isoValue = '2024-01-15T15:30:00Z';
    const expected = normalize(formatDate(isoValue, 'en'));

    expect(normalize(formatDate(new Date(isoValue), 'en'))).toBe(expected);
    expect(normalize(formatDate(new Date(isoValue).getTime(), 'en'))).toBe(
      expected,
    );
  });

  test('uses the short Spanish month name for es', () => {
    expect(formatDate('2024-01-15T15:30:00Z', 'es')).toContain('ene');
  });
});
