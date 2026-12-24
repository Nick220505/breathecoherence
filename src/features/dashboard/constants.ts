export const REPORT_PERIOD_PRESETS = [
  'this-month',
  'last-month',
  'this-quarter',
  'last-quarter',
  'this-year',
  'last-year',
  'last-12-months',
] as const;
export const REPORT_PERIODS = [...REPORT_PERIOD_PRESETS, 'custom'] as const;
export const FIRST_REPORT_DATE = '2020-01-01';
