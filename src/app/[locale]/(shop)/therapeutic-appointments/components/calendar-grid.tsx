import { Fragment, type ReactNode } from 'react';
import { useLocale } from 'next-intl';

import { WORKING_HOURS } from '@/features/appointments/constants';
import { formatHour } from '@/features/appointments/dates';
import { formatCalendarDate, formatWeekday } from '@/lib/format-date';
import { cn } from '@/lib/utils';

interface CalendarGridProps {
  dates: string[];
  isLoading: boolean;
  renderSlot: (date: string, hour: number) => ReactNode;
}

export function CalendarGrid({
  dates,
  isLoading,
  renderSlot,
}: Readonly<CalendarGridProps>) {
  const locale = useLocale();
  const isSingleDay = dates.length === 1;

  return (
    <div
      aria-busy={isLoading}
      className={cn(
        'overflow-x-auto rounded-lg border transition-opacity',
        isLoading && 'pointer-events-none opacity-50',
      )}
    >
      <div
        className={cn('grid', !isSingleDay && 'min-w-[720px]')}
        style={{
          gridTemplateColumns: isSingleDay
            ? '5rem minmax(0, 1fr)'
            : `repeat(${dates.length + 1}, minmax(0, 1fr))`,
        }}
      >
        <div className="bg-muted border-b p-3" />
        {dates.map((date) => (
          <div
            key={date}
            className="bg-muted border-b border-l p-3 text-center font-medium"
          >
            <span className="block">{formatWeekday(date, locale)}</span>
            <span className="text-muted-foreground text-sm">
              {formatCalendarDate(date, locale, 'long')}
            </span>
          </div>
        ))}
        {WORKING_HOURS.map((hour) => (
          <div key={hour} className="contents">
            <div className="bg-muted border-b p-3 text-center text-sm font-medium">
              {formatHour(hour)}
            </div>
            {dates.map((date) => (
              <Fragment key={date}>{renderSlot(date, hour)}</Fragment>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
