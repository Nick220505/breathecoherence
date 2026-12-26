import { expect, test } from 'vitest';

import {
  CUSTOMER_NOTIFICATION_LIMIT,
  CUSTOMER_ORDER_NOTIFICATION_LIMIT,
} from './constants';

test('the orders of a customer leave room for the other notices', () => {
  expect(CUSTOMER_ORDER_NOTIFICATION_LIMIT).toBeGreaterThan(0);
  expect(CUSTOMER_ORDER_NOTIFICATION_LIMIT).toBeLessThan(
    CUSTOMER_NOTIFICATION_LIMIT,
  );
});
