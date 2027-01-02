import { describe, expect, test } from 'vitest';

import { STORE_STATE } from '@/features/taxes/constants';

import { US_STATES } from './us-states';

const labels = US_STATES.map(({ label }) => label);
const values = US_STATES.map(({ value }) => value);

describe('the states of the delivery form', () => {
  test('are the 50 states and the District of Columbia, once each', () => {
    expect(new Set(values).size).toBe(51);
    expect(new Set(labels).size).toBe(51);
    expect(values).toHaveLength(51);
    expect(values).toContain('DC');
  });

  test('have the two letters that the payment providers expect', () => {
    for (const value of values) expect(value).toMatch(/^[A-Z]{2}$/);
  });

  test('are easy to find because they are in alphabetical order', () => {
    expect(labels).toEqual(labels.toSorted());
  });

  test('include the one of the store', () => {
    expect(US_STATES).toContainEqual({ value: STORE_STATE, label: 'Florida' });
  });
});
