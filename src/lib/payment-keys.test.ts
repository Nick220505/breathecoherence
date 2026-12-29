import { expect, test } from 'vitest';

import { getMisplacedPaymentKeys } from './payment-keys';

const liveKeys = {
  STRIPE_SECRET_KEY: 'sk_live_secret',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_live_public',
  PAYPAL_ENV: 'live',
};
const testKeys = {
  STRIPE_SECRET_KEY: 'sk_test_secret',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'pk_test_public',
  PAYPAL_ENV: 'sandbox',
};

test('accepts live keys in production, also a restricted one', () => {
  expect(
    getMisplacedPaymentKeys({ ...liveKeys, VERCEL_ENV: 'production' }),
  ).toEqual([]);
  expect(
    getMisplacedPaymentKeys({
      ...liveKeys,
      STRIPE_SECRET_KEY: 'rk_live_secret',
      VERCEL_ENV: 'production',
    }),
  ).toEqual([]);
});

test('names every test key in production', () => {
  expect(
    getMisplacedPaymentKeys({ ...testKeys, VERCEL_ENV: 'production' }),
  ).toEqual([
    'STRIPE_SECRET_KEY must be a key that starts with sk_live_ or rk_live_ here',
    'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must be a key that starts with pk_live_ here',
    'PAYPAL_ENV must be "live" here',
  ]);
});

test.each([undefined, '', 'Live', 'live ', 'production'])(
  'rejects PAYPAL_ENV %j in production, because the app would use the sandbox',
  (PAYPAL_ENV) => {
    expect(
      getMisplacedPaymentKeys({
        ...liveKeys,
        PAYPAL_ENV,
        VERCEL_ENV: 'production',
      }),
    ).toEqual(['PAYPAL_ENV must be "live" here']);
  },
);

test('rejects live keys outside production', () => {
  expect(
    getMisplacedPaymentKeys({ ...liveKeys, VERCEL_ENV: 'preview' }),
  ).toEqual([
    'STRIPE_SECRET_KEY takes real money and must not be here',
    'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY takes real money and must not be here',
    'PAYPAL_ENV takes real money and must not be here',
  ]);
});

test('accepts test keys and missing keys outside production', () => {
  expect(
    getMisplacedPaymentKeys({ ...testKeys, VERCEL_ENV: 'preview' }),
  ).toEqual([]);
  expect(getMisplacedPaymentKeys({ VERCEL_ENV: 'preview' })).toEqual([]);
});

test('never writes the value of a key', () => {
  const problems = [
    ...getMisplacedPaymentKeys({ ...testKeys, VERCEL_ENV: 'production' }),
    ...getMisplacedPaymentKeys({ ...liveKeys, VERCEL_ENV: 'preview' }),
  ].join(' ');

  expect(problems).not.toMatch(/_secret|_public\b/);
});

test('checks nothing outside Vercel', () => {
  expect(getMisplacedPaymentKeys(liveKeys)).toEqual([]);
  expect(getMisplacedPaymentKeys(testKeys)).toEqual([]);
});
