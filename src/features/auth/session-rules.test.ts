import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import {
  isPasswordConfirmationPending,
  isStaffSessionOver,
} from './session-rules';

const createdAt = new Date('2027-01-04T08:00:00Z');

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test.each(['EMPLOYEE', 'THERAPIST', 'ADMIN'])(
  'the session of the role %s ends after a working day',
  (role) => {
    vi.setSystemTime('2027-01-04T19:59:59Z');
    expect(isStaffSessionOver({ role, createdAt })).toBe(false);

    vi.setSystemTime('2027-01-04T20:00:00Z');
    expect(isStaffSessionOver({ role, createdAt })).toBe(true);
  },
);

test.each(['USER', null, undefined])(
  'the session of a customer (%s) does not end early',
  (role) => {
    vi.setSystemTime('2027-01-10T08:00:00Z');

    expect(isStaffSessionOver({ role, createdAt })).toBe(false);
  },
);

test('a password is enough for 15 minutes', () => {
  vi.setSystemTime('2027-01-04T08:14:59Z');
  expect(isPasswordConfirmationPending({ createdAt })).toBe(false);

  vi.setSystemTime('2027-01-04T08:15:00Z');
  expect(isPasswordConfirmationPending({ createdAt })).toBe(true);
});
