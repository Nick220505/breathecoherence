import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { buildOrderReference, readOrderReference } from './order-reference';

vi.mock('server-only', () => ({}));

const PAYPAL_ORDER_ID = 'PAYPAL-1';

beforeEach(() => {
  vi.stubEnv('PAYPAL_CLIENT_SECRET', 'test-secret');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('order references', () => {
  test.each(['order-1', 'order.with.dots'])(
    'reads back the order %s that the store signed',
    (orderId) => {
      const reference = buildOrderReference(orderId, PAYPAL_ORDER_ID);

      expect(reference.startsWith(`${orderId}.`)).toBe(true);
      expect(readOrderReference(reference, PAYPAL_ORDER_ID)).toBe(orderId);
    },
  );

  test('rejects the signature of another PayPal order', () => {
    const reference = buildOrderReference('order-1', 'PAYPAL-2');

    expect(readOrderReference(reference, PAYPAL_ORDER_ID)).toBeUndefined();
  });

  test('rejects a signature moved to another order of the store', () => {
    const reference = buildOrderReference('order-1', PAYPAL_ORDER_ID).replace(
      'order-1',
      'order-2',
    );

    expect(readOrderReference(reference, PAYPAL_ORDER_ID)).toBeUndefined();
  });

  test('rejects a signature made with another secret', () => {
    vi.stubEnv('PAYPAL_CLIENT_SECRET', 'another-secret');
    const reference = buildOrderReference('order-1', PAYPAL_ORDER_ID);
    vi.stubEnv('PAYPAL_CLIENT_SECRET', 'test-secret');

    expect(readOrderReference(reference, PAYPAL_ORDER_ID)).toBeUndefined();
  });

  test.each([
    undefined,
    '',
    'order-1',
    'order-1.',
    'order-1.short',
    '.signature',
  ])('rejects the reference %s', (reference) => {
    expect(readOrderReference(reference, PAYPAL_ORDER_ID)).toBeUndefined();
  });
});
