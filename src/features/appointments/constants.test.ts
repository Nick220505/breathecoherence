import { expect, test } from 'vitest';

import {
  APPOINTMENT_PRICE_CENTS,
  MAX_BOOKING_DAYS_AHEAD,
  MAX_UPCOMING_APPOINTMENTS,
  UPCOMING_AVAILABILITY_DAYS,
  WORKING_DAYS,
  WORKING_HOURS,
} from './constants';

const SATURDAY = 6;
const SUNDAY = 0;

test('appointments are from Monday to Friday, from 7:00 to 17:00', () => {
  expect(WORKING_DAYS).toEqual([1, 2, 3, 4, 5]);
  expect(WORKING_DAYS).not.toContain(SATURDAY);
  expect(WORKING_DAYS).not.toContain(SUNDAY);
  expect(WORKING_HOURS[0]).toBe(7);
  expect(WORKING_HOURS.at(-1)).toBe(16);
});

test('no hour between the first and the last is missing', () => {
  expect(WORKING_HOURS).toEqual(
    WORKING_HOURS.map((_, index) => WORKING_HOURS[0] + index),
  );
});

test('every hour that is shown can be booked', () => {
  expect(UPCOMING_AVAILABILITY_DAYS).toBeLessThanOrEqual(
    MAX_BOOKING_DAYS_AHEAD,
  );
  expect(MAX_UPCOMING_APPOINTMENTS).toBeGreaterThan(0);
});

test('an appointment costs $50.00', () => {
  expect(APPOINTMENT_PRICE_CENTS).toBe(5_000);
});
