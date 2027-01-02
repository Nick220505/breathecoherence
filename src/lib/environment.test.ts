import { expect, test } from 'vitest';

import { getMissingEnvironmentVariables } from './environment';

const completeEnvironment = {
  DATABASE_URL: 'set',
  BETTER_AUTH_SECRET: 'set',
  EMAIL_FROM: 'set',
  RESEND_API_KEY: 'set',
  ALERT_EMAIL: 'set',
  CRON_SECRET: 'set',
  DEEPL_API_KEY: 'set',
  GEMINI_API_KEY: 'set',
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: 'set',
  STRIPE_SECRET_KEY: 'set',
  STRIPE_WEBHOOK_SECRET: 'set',
  NEXT_PUBLIC_PAYPAL_CLIENT_ID: 'set',
  PAYPAL_CLIENT_SECRET: 'set',
  PAYPAL_WEBHOOK_ID: 'set',
  BLOB_STORE_ID: 'set',
};

test('reports nothing when every variable is set', () => {
  expect(getMissingEnvironmentVariables(completeEnvironment)).toEqual([]);
});

test('names each missing or empty variable and what stops working', () => {
  expect(
    getMissingEnvironmentVariables({
      ...completeEnvironment,
      STRIPE_WEBHOOK_SECRET: undefined,
      CRON_SECRET: '',
    }),
  ).toEqual([
    'CRON_SECRET (needed for scheduled jobs)',
    'STRIPE_WEBHOOK_SECRET (needed for confirming card payments when the customer closes the page)',
  ]);
});

test('accepts either way of connecting the photo store', () => {
  const withoutStore = { ...completeEnvironment, BLOB_STORE_ID: undefined };

  expect(
    getMissingEnvironmentVariables({
      ...withoutStore,
      BLOB_READ_WRITE_TOKEN: 'set',
    }),
  ).toEqual([]);
  expect(getMissingEnvironmentVariables(withoutStore)).toHaveLength(1);
});
