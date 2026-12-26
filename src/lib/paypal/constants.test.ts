import { expect, test } from 'vitest';

import { CARD_PAYMENT_CURRENCY } from '@/features/checkout/constants';

import {
  ACCESS_TOKEN_EXPIRY_BUFFER_SECONDS,
  DECLINED_CAPTURE_STATUSES,
  PAYPAL_CURRENCY,
  REQUEST_TIMEOUT_MS,
} from './constants';

test('PayPal and the cards charge in the same currency', () => {
  expect(PAYPAL_CURRENCY).toBe(CARD_PAYMENT_CURRENCY.toUpperCase());
});

test('an access token is renewed before a slow request could outlive it', () => {
  expect(ACCESS_TOKEN_EXPIRY_BUFFER_SECONDS * 1_000).toBeGreaterThan(
    REQUEST_TIMEOUT_MS,
  );
});

test('a payment that is complete or on hold is not declined', () => {
  expect(DECLINED_CAPTURE_STATUSES).toEqual(['DECLINED', 'FAILED']);
});
