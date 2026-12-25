import { CalendarDays } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { formatHour } from '@/features/appointments/dates';
import type { CustomerAppointment } from '@/features/appointments/types';
import { formatCalendarDate } from '@/lib/format-date';

interface AppointmentCardProps {
  appointment: CustomerAppointment;
  onReschedule: () => void;
  onCancel: () => void;
}

export function AppointmentCard({
  appointment,
  onReschedule,
  onCancel,
}: Readonly<AppointmentCardProps>) {
  const t = useTranslations('AppointmentCard');
  const locale = useLocale();

  return (
    <article className="bg-card hover:bg-muted/30 flex flex-col justify-between gap-4 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center">
      <div className="flex items-center gap-3">
        <span className="bg-primary/10 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
          <CalendarDays className="h-5 w-5" />
        </span>
        <div>
          <h3 className="font-medium">{appointment.therapistName}</h3>
          <p className="text-muted-foreground text-sm">
            {formatCalendarDate(appointment.appointmentDate, locale)} ·{' '}
            {formatHour(appointment.hour)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onReschedule}>
          {t('reschedule')}
        </Button>
        <Button variant="outline" size="sm" onClick={onCancel}>
          {t('cancel')}
        </Button>
      </div>
    </article>
  );
}
