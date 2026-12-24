'use client';

import { useLocale, useTranslations } from 'next-intl';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatHour } from '@/features/appointments/dates';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';
import { formatCalendarDate } from '@/lib/format-date';

interface AppointmentDetailsDialogProps {
  appointment: TherapistAppointmentDetails;
  onClose: () => void;
}

export function AppointmentDetailsDialog({
  appointment,
  onClose,
}: Readonly<AppointmentDetailsDialogProps>) {
  const t = useTranslations('AppointmentDetailsDialog');
  const locale = useLocale();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">{t('date')}</dt>
            <dd>
              {formatCalendarDate(appointment.appointmentDate, locale, 'full')}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('time')}</dt>
            <dd>{formatHour(appointment.hour)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('customerName')}</dt>
            <dd>{appointment.customerName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('customerEmail')}</dt>
            <dd>{appointment.customerEmail}</dd>
          </div>
        </dl>
      </DialogContent>
    </Dialog>
  );
}
