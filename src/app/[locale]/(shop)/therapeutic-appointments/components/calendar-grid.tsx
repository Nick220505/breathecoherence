import type { ReactNode } from 'react';
import { useLocale } from 'next-intl';

import { WORKING_HOURS } from '@/features/appointments/constants';
import { formatHour } from '@/features/appointments/dates';
import { formatShortDay, formatWeekday } from '@/lib/format-date';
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
        'relative overflow-x-auto rounded-2xl border transition-opacity',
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
        <div />
        {dates.map((date) => (
          <div
            key={date}
            className="border-l px-2 py-3 text-center font-medium"
          >
            <span className="block">{formatWeekday(date, locale)}</span>
            <span className="text-muted-foreground text-sm font-normal">
              {formatShortDay(date, locale)}
            </span>
          </div>
        ))}
        {WORKING_HOURS.map((hour) => (
          <div key={hour} className="contents">
            <div className="text-muted-foreground flex items-center justify-center border-t p-2 text-sm tabular-nums">
              {formatHour(hour)}
            </div>
            {dates.map((date) => (
              <div key={date} className="grid min-w-0 border-t border-l p-1">
                {renderSlot(date, hour)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
