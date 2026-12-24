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
    'border-b border-l p-3 text-center text-sm transition-colors';

  if (appointment) {
    return (
      <button
        type="button"
        aria-label={`${slotLabel}, ${appointment.customerName}`}
        onClick={() => onAppointmentSelect(appointment)}
        className={`${cellClassName} bg-primary/15 hover:bg-primary/25 truncate font-medium`}
      >
        {appointment.customerName}
        {isDayView && (
          <span className="text-muted-foreground block truncate font-normal">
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
        className={`${cellClassName} flex items-center justify-center gap-1 bg-amber-500/20 hover:bg-amber-500/30`}
      >
        <Lock className="h-3.5 w-3.5" />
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
        className={`${cellClassName} bg-green-500/80 text-white hover:bg-green-600`}
      >
        {t('available')}
      </button>
    );
  }

  return (
    <div className={`${cellClassName} text-muted-foreground`}>
      {t('unavailable')}
    </div>
  );
}
