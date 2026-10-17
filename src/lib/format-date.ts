const DISPLAY_TIME_ZONE = 'America/New_York';

interface FormatDateOptions {
  withTime?: boolean;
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
