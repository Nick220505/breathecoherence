import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { reportFilterSchema } from './validators';

describe('reportFilterSchema', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-01T00:30:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('keeps only the period for a preset', () => {
    const { data } = reportFilterSchema.safeParse({
      period: 'last-quarter',
      from: '',
      to: 'anything',
    });

    expect(data).toEqual({ period: 'last-quarter' });
  });

  test('accepts chosen dates up to today in Florida', () => {
    const filter = { period: 'custom', from: '2026-12-31', to: '2026-12-31' };

    expect(reportFilterSchema.safeParse(filter).data).toEqual(filter);
  });

  test.each([
    ['an unknown period', { period: 'last-century' }, 'period'],
    ['a repeated period', { period: ['this-year', 'last-year'] }, 'period'],
    ['missing dates', { period: 'custom' }, 'from'],
    [
      'a date that does not exist',
      { period: 'custom', from: '2026-02-30', to: '2026-03-31' },
      'from',
    ],
    [
      'a start before the first report date',
      { period: 'custom', from: '0001-01-01', to: '2026-03-31' },
      'from',
    ],
    [
      'an end before the start',
      { period: 'custom', from: '2026-03-31', to: '2026-03-01' },
      'to',
    ],
    [
      'a date that has not arrived in Florida',
      { period: 'custom', from: '2026-12-01', to: '2027-01-01' },
      'to',
    ],
  ])('rejects %s', (_reason, filter, field) => {
    const { success, error } = reportFilterSchema.safeParse(filter);

    expect(success).toBe(false);
    expect(error?.issues[0]?.path).toEqual([field]);
  });
});
