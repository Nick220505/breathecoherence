import { cacheLife } from 'next/cache';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { getCurrentYear } from './current-year';

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

describe('getCurrentYear', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('returns the year and checks it again every day', async () => {
    vi.useFakeTimers({ now: new Date('2027-06-01T12:00:00Z') });

    const year = await getCurrentYear();

    expect(year).toBe(2027);
    expect(cacheLife).toHaveBeenCalledWith('days');
  });
});
