import { getMonthEnd, getMonthStart } from '@/features/appointments/dates';

import type { ReportDateRange } from './types';
import type { ReportFilter } from './validators';

export function getReportDateRange(
  filter: ReportFilter,
  today: string,
): ReportDateRange {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const quarterOffset = -((month - 1) % 3);

  switch (filter.period) {
    case 'this-month':
      return { startDate: getMonthStart(today), endDate: today };
    case 'last-month':
      return {
        startDate: getMonthStart(today, -1),
        endDate: getMonthEnd(today, -1),
      };
    case 'this-quarter':
      return {
        startDate: getMonthStart(today, quarterOffset),
        endDate: today,
      };
    case 'last-quarter':
      return {
        startDate: getMonthStart(today, quarterOffset - 3),
        endDate: getMonthEnd(today, quarterOffset - 1),
      };
    case 'this-year':
      return { startDate: `${year}-01-01`, endDate: today };
    case 'last-year':
      return { startDate: `${year - 1}-01-01`, endDate: `${year - 1}-12-31` };
    case 'last-12-months':
      return { startDate: getMonthStart(today, -11), endDate: today };
    case 'custom':
      return { startDate: filter.from, endDate: filter.to };
  }
}
