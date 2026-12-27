import { Lock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { formatHour } from '@/features/appointments/dates';
import type {
  ScheduledAppointmentSlot,
  TherapistAppointmentDetails,
} from '@/features/appointments/types';
import { formatWeekday } from '@/lib/format-date';

interface AgendaSlotProps {
  date: string;
  hour: number;
  status: ScheduledAppointmentSlot['status'] | undefined;
  appointment: TherapistAppointmentDetails | undefined;
  isDayView: boolean;
  onAppointmentSelect: (appointment: TherapistAppointmentDetails) => void;
  onHourSelect: (isBlocked: boolean) => void;
}

export function AgendaSlot({
  date,
  hour,
  status,
  appointment,
  isDayView,
  onAppointmentSelect,
  onHourSelect,
}: Readonly<AgendaSlotProps>) {
  const t = useTranslations('AgendaSlot');
  const locale = useLocale();
  const slotLabel = `${formatWeekday(date, locale)} ${formatHour(hour)}`;
  const cellClassName =
    'focus-visible:ring-ring/50 min-h-11 min-w-0 rounded-lg px-2 text-center text-sm outline-none transition-colors focus-visible:ring-[3px]';

  if (appointment) {
    return (
      <button
        type="button"
        aria-label={`${slotLabel}, ${appointment.customerName}`}
        onClick={() => onAppointmentSelect(appointment)}
        className={`${cellClassName} bg-primary text-primary-foreground hover:bg-primary/90 truncate py-1 font-medium`}
      >
        {appointment.customerName}
        {isDayView && (
          <span className="block truncate font-normal opacity-90">
            {appointment.customerEmail}
          </span>
        )}
      </button>
    );
  }

  if (status === 'BLOCKED') {
    return (
      <button
        type="button"
        aria-label={`${slotLabel}, ${t('blocked')}`}
        onClick={() => onHourSelect(true)}
        className={`${cellClassName} bg-warning text-warning-foreground hover:bg-warning/70 flex items-center justify-center gap-1`}
      >
        <Lock className="size-3.5" />
        {t('blocked')}
      </button>
    );
  }

  if (status === 'AVAILABLE') {
    return (
      <button
        type="button"
        aria-label={`${slotLabel}, ${t('available')}`}
        onClick={() => onHourSelect(false)}
        className={`${cellClassName} bg-success text-success-foreground hover:bg-success/70`}
      >
        {t('available')}
      </button>
    );
  }

  return (
    <div className="bg-muted/50 min-h-11 rounded-lg">
      <span className="sr-only">{t('unavailable')}</span>
    </div>
  );
}
