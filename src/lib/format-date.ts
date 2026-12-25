const DISPLAY_TIME_ZONE = 'America/New_York';

interface FormatDateOptions {
  withTime?: boolean;
}

export function formatCalendarDate(
  date: string,
  locale: string,
  dateStyle: 'medium' | 'long' | 'full' = 'medium',
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle,
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function formatWeekday(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00.000Z`));
}

export function formatDate(
  value: Date | string | number,
  locale: string,
  { withTime = true }: FormatDateOptions = {},
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: withTime ? 'short' : undefined,
    timeZone: DISPLAY_TIME_ZONE,
  }).format(new Date(value));
}
