import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

interface AgendaToolbarProps {
  isDayView: boolean;
  onDaySelect: () => void;
  onWeekSelect: () => void;
  onTodaySelect: () => void;
}

export function AgendaToolbar({
  isDayView,
  onDaySelect,
  onWeekSelect,
  onTodaySelect,
}: Readonly<AgendaToolbarProps>) {
  const t = useTranslations('AgendaToolbar');

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div
        role="group"
        aria-label={t('view')}
        className="bg-muted flex gap-1 rounded-full p-1"
      >
        <Button
          variant={isDayView ? 'default' : 'ghost'}
          size="sm"
          aria-pressed={isDayView}
          onClick={onDaySelect}
        >
          {t('day')}
        </Button>
        <Button
          variant={isDayView ? 'ghost' : 'default'}
          size="sm"
          aria-pressed={!isDayView}
          onClick={onWeekSelect}
        >
          {t('week')}
        </Button>
      </div>
      <Button variant="outline" size="sm" onClick={onTodaySelect}>
        {t('today')}
      </Button>
    </div>
  );
}
