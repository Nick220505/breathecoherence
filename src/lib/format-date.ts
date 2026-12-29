import { STORE_TIME_ZONE } from './calendar';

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

export function formatMonth(
  month: string,
  locale: string,
  monthStyle: 'short' | 'long' = 'long',
): string {
  return new Intl.DateTimeFormat(locale, {
    month: monthStyle,
    year: monthStyle === 'short' ? '2-digit' : 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T12:00:00.000Z`));
}

export function formatShortDay(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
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
    timeZone: STORE_TIME_ZONE,
  }).format(new Date(value));
}
