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
      <div role="group" aria-label={t('view')} className="flex gap-2">
        <Button
          variant={isDayView ? 'default' : 'outline'}
          size="sm"
          aria-pressed={isDayView}
          onClick={onDaySelect}
        >
          {t('day')}
        </Button>
        <Button
          variant={isDayView ? 'outline' : 'default'}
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
