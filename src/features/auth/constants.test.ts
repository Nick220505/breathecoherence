import { expect, test } from 'vitest';

import { PRODUCTION_URL } from '@/lib/site';

import {
  AUTH_ALLOWED_HOSTS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PENDING_REGISTRATION_EXPIRY_SECONDS,
  VERIFICATION_CODE_ALLOWED_ATTEMPTS,
  VERIFICATION_CODE_EXPIRY_SECONDS,
  VERIFICATION_CODE_LENGTH,
} from './constants';

test('people can sign in on the real site and on their own computer', () => {
  expect(AUTH_ALLOWED_HOSTS).toContain(new URL(PRODUCTION_URL).host);
  expect(AUTH_ALLOWED_HOSTS).toContain('localhost:*');
});

test('no other site can use the sign-in', () => {
  const wildcardHosts = AUTH_ALLOWED_HOSTS.filter((host) => host.includes('*'));

  expect(wildcardHosts).toEqual(['localhost:*']);
});

test('a password has at least 8 characters and fits a long phrase', () => {
  expect(MIN_PASSWORD_LENGTH).toBeGreaterThanOrEqual(8);
  expect(MAX_PASSWORD_LENGTH).toBeGreaterThanOrEqual(64);
});

test('a code is too hard to guess with the allowed attempts', () => {
  const possibleCodes = 10 ** VERIFICATION_CODE_LENGTH;

  expect(VERIFICATION_CODE_ALLOWED_ATTEMPTS / possibleCodes).toBeLessThan(
    0.0001,
  );
});

test('the email can say in whole minutes when the code expires', () => {
  expect(VERIFICATION_CODE_EXPIRY_SECONDS % 60).toBe(0);
});

test('a registration waits longer than its code, so it can ask for another', () => {
  expect(PENDING_REGISTRATION_EXPIRY_SECONDS).toBeGreaterThan(
    VERIFICATION_CODE_EXPIRY_SECONDS,
  );
});
