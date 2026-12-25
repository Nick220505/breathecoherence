import { useTranslations } from 'next-intl';

import { getDayOfWeek } from '@/features/appointments/dates';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';

interface ScheduleSlotProps {
  date: string;
  hour: number;
  status: ScheduledAppointmentSlot['status'] | undefined;
  isBookable: boolean;
  isDisabled: boolean;
  onSelect: () => void;
}

export function ScheduleSlot({
  date,
  hour,
  status,
  isBookable,
  isDisabled,
  onSelect,
}: Readonly<ScheduleSlotProps>) {
  const t = useTranslations('ScheduleSlot');
  const isAvailable = status === 'AVAILABLE';
  const cellClassName =
    'border-b border-l p-3 text-center text-sm transition-colors';

  if (status === 'BOOKED') {
    return (
      <div className={`${cellClassName} bg-muted text-muted-foreground`}>
        {t('occupied')}
      </div>
    );
  }

  if (isBookable && isAvailable) {
    return (
      <button
        type="button"
        aria-label={`${t(`days.${getDayOfWeek(date)}`)} ${hour}:00, ${t('available')}`}
        disabled={isDisabled}
        onClick={onSelect}
        className={`${cellClassName} bg-green-500/80 text-white hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {t('available')}
      </button>
    );
  }

  return (
    <div
      className={`${cellClassName} ${
        isAvailable ? 'bg-green-500/80 text-white' : 'bg-background'
      }`}
    >
      {isAvailable ? t('available') : t('unavailable')}
    </div>
  );
}
