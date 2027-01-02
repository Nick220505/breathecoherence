import { expect, test } from 'vitest';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

import {
  FIRST_REPORT_DATE,
  REPORT_PERIOD_PRESETS,
  REPORT_PERIODS,
} from './constants';

test.each([
  { language: 'English', messages: en },
  { language: 'Spanish', messages: es },
])('every report period has a name in $language', ({ messages }) => {
  expect(Object.keys(messages.ReportPeriodForm.periods).sort()).toEqual(
    REPORT_PERIODS.toSorted(),
  );
});

test('choosing the dates is the only period that is not ready made', () => {
  expect(REPORT_PERIODS.slice(0, -1)).toEqual([...REPORT_PERIOD_PRESETS]);
  expect(REPORT_PERIODS.at(-1)).toBe('custom');
});

test('the first date that can be reported is a real one', () => {
  expect(new Date(FIRST_REPORT_DATE).toISOString().slice(0, 10)).toBe(
    FIRST_REPORT_DATE,
  );
});
