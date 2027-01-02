import { expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.stubEnv('STRIPE_SECRET_KEY', 'sk_test_123');

test('limits how long a request to Stripe can take', async () => {
  const { stripe } = await import('./stripe');

  expect(stripe.getApiField('timeout')).toBe(20_000);
});
