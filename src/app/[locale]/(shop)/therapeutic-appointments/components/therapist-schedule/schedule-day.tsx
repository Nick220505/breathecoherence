import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { formatHour } from '@/features/appointments/dates';
import { formatShortDay, formatWeekday } from '@/lib/format-date';
import { cn } from '@/lib/utils';

interface ScheduleDayProps {
  date: string;
  hours: number[];
  isBookable: boolean;
  isDisabled: boolean;
  onSelect: (hour: number) => void;
}

export function ScheduleDay({
  date,
  hours,
  isBookable,
  isDisabled,
  onSelect,
}: Readonly<ScheduleDayProps>) {
  const t = useTranslations('ScheduleDay');
  const locale = useLocale();
  const weekday = formatWeekday(date, locale);

  return (
    <li
      className={cn(
        'grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-4 py-4 md:grid-cols-1 md:content-start md:rounded-2xl md:p-3',
        hours.length > 0 && 'md:bg-muted/60',
      )}
    >
      <h3
        className={cn(
          'font-sans md:text-center',
          hours.length === 0 && 'text-muted-foreground',
        )}
      >
        <span className="block font-medium">{weekday}</span>
        <span className="text-muted-foreground text-sm font-normal">
          {formatShortDay(date, locale)}
        </span>
      </h3>
      {hours.length === 0 ? (
        <p className="text-muted-foreground text-sm md:text-center">
          {t('noOpenHours')}
        </p>
      ) : (
        <ul
          aria-label={t('openHours', { weekday })}
          className="flex flex-wrap gap-2 md:grid"
        >
          {hours.map((hour) => (
            <li key={hour}>
              {isBookable ? (
                <Button
                  variant="outline"
                  className="hover:border-primary hover:text-brand w-full tabular-nums"
                  aria-label={`${weekday} ${formatHour(hour)}, ${t('available')}`}
                  disabled={isDisabled}
                  onClick={() => onSelect(hour)}
                >
                  {formatHour(hour)}
                </Button>
              ) : (
                <span className="bg-card flex h-10 items-center justify-center rounded-full border px-4 text-sm tabular-nums">
                  {formatHour(hour)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
