import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from 'vitest';

import {
  ABANDONED_ORDER_HOURS,
  CONFIRMATION_RETRY_DAYS,
  CONFIRMATION_RETRY_DELAY_MINUTES,
  ORDER_STATUS_COLORS,
  ORDER_STATUSES,
} from './constants';

const styles = readFileSync(
  path.resolve(import.meta.dirname, '../../app/globals.css'),
  'utf8',
);

test('orders go through these states', () => {
  expect(ORDER_STATUSES).toEqual([
    'PENDING',
    'PAID',
    'SHIPPED',
    'RETURNED',
    'CANCELLED',
  ]);
});

test.each(ORDER_STATUSES)(
  'the color of %s in the charts exists in the styles',
  (status) => {
    const [, variable] =
      /^var\((--[\w-]+)\)$/.exec(ORDER_STATUS_COLORS[status]) ?? [];

    expect(variable).toContain(status.toLowerCase());
    expect(styles).toContain(`  ${variable}: `);
  },
);

test('every state has its own color', () => {
  expect(new Set(Object.values(ORDER_STATUS_COLORS)).size).toBe(
    ORDER_STATUSES.length,
  );
});

test('a confirmation is retried before the retries end', () => {
  expect(CONFIRMATION_RETRY_DELAY_MINUTES).toBeLessThan(
    CONFIRMATION_RETRY_DAYS * 24 * 60,
  );
});

test('a customer has at least a day to finish an online payment', () => {
  expect(ABANDONED_ORDER_HOURS).toBeGreaterThanOrEqual(24);
});
