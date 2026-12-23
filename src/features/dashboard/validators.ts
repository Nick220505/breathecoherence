import { z } from 'zod';

import { getCurrentDateInFlorida } from '@/features/appointments/dates';

import { FIRST_REPORT_DATE, REPORT_PERIOD_PRESETS } from './constants';

export const reportFilterSchema = z.discriminatedUnion('period', [
  z.object({ period: z.enum(REPORT_PERIOD_PRESETS) }),
  z
    .object({
      period: z.literal('custom'),
      from: z.iso.date().refine((from) => from >= FIRST_REPORT_DATE),
      to: z.iso.date().refine((to) => to <= getCurrentDateInFlorida()),
    })
    .refine(({ from, to }) => from <= to, { path: ['to'] }),
]);
export type ReportFilter = z.infer<typeof reportFilterSchema>;
