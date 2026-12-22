import { describe, expect, test } from 'vitest';

import { orders } from './schema';

describe('orders table', () => {
  test('creates orders as pending unless a status is given', () => {
    expect(orders.status.default).toBe('PENDING');
  });
});
