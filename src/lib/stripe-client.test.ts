import { loadStripe } from '@stripe/stripe-js';
import { afterEach, expect, test, vi } from 'vitest';

import { loadLocalizedStripe } from './stripe-client';

vi.mock('@stripe/stripe-js', () => ({ loadStripe: vi.fn() }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

test('loads Stripe with the public key and the language of the page', async () => {
  vi.stubEnv('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', 'pk_test_1');
  const stripe = { elements: vi.fn() };
  vi.mocked(loadStripe).mockResolvedValue(stripe as never);

  expect(await loadLocalizedStripe('es')).toBe(stripe);
  expect(loadStripe).toHaveBeenCalledExactlyOnceWith('pk_test_1', {
    locale: 'es',
  });
});

test('says that the public key is missing instead of loading Stripe', () => {
  vi.stubEnv('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', '');

  expect(() => loadLocalizedStripe('en')).toThrow(
    'Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY environment variable',
  );
  expect(loadStripe).not.toHaveBeenCalled();
});
