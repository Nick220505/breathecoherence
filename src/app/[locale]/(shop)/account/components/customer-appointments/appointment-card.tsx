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
    <article className="bg-card flex flex-col justify-between gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center">
      <div>
        <h3 className="font-heading text-lg font-medium">
          {appointment.therapistName}
        </h3>
        <p className="text-muted-foreground">
          {formatCalendarDate(appointment.appointmentDate, locale)} ·{' '}
          {formatHour(appointment.hour)}
        </p>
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
