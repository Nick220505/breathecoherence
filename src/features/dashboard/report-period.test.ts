import { describe, expect, test } from 'vitest';

import { getReportDateRange } from './report-period';

describe('getReportDateRange', () => {
  test.each([
    ['this-month', '2026-12-23', '2026-12-01', '2026-12-23'],
    ['last-month', '2026-12-23', '2026-11-01', '2026-11-30'],
    ['last-month', '2027-01-01', '2026-12-01', '2026-12-31'],
    ['last-month', '2028-03-31', '2028-02-01', '2028-02-29'],
    ['this-quarter', '2026-12-23', '2026-10-01', '2026-12-23'],
    ['last-quarter', '2026-12-23', '2026-07-01', '2026-09-30'],
    ['last-quarter', '2027-02-10', '2026-10-01', '2026-12-31'],
    ['this-year', '2026-12-23', '2026-01-01', '2026-12-23'],
    ['last-year', '2027-01-01', '2026-01-01', '2026-12-31'],
    ['last-12-months', '2026-12-23', '2026-01-01', '2026-12-23'],
  ] as const)(
    '%s on %s covers %s to %s',
    (period, today, startDate, endDate) => {
      expect(getReportDateRange({ period }, today)).toEqual({
        startDate,
        endDate,
      });
    },
  );

  test('uses the chosen dates as they are', () => {
    expect(
      getReportDateRange(
        { period: 'custom', from: '2025-01-01', to: '2025-03-31' },
        '2026-12-23',
      ),
    ).toEqual({ startDate: '2025-01-01', endDate: '2025-03-31' });
  });
});
