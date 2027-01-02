import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test('charges real money only when PAYPAL_ENV is live', async () => {
  vi.stubEnv('PAYPAL_ENV', 'live');

  expect(await import('./environment')).toMatchObject({
    PAYPAL_ENVIRONMENT: 'production',
    PAYPAL_API_BASE: 'https://api-m.paypal.com',
  });
});

test.each([undefined, '', 'sandbox', 'LIVE', 'production'])(
  'uses the test account when PAYPAL_ENV is %s',
  async (value) => {
    vi.stubEnv('PAYPAL_ENV', value);

    expect(await import('./environment')).toMatchObject({
      PAYPAL_ENVIRONMENT: 'sandbox',
      PAYPAL_API_BASE: 'https://api-m.sandbox.paypal.com',
    });
  },
);
