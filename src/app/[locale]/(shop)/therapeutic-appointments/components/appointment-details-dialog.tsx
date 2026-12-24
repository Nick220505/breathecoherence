'use client';

import { useLocale, useTranslations } from 'next-intl';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';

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
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(new Date(`${appointment.appointmentDate}T12:00:00.000Z`));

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
            <dd>{formattedDate}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{t('time')}</dt>
            <dd>{`${appointment.hour.toString().padStart(2, '0')}:00`}</dd>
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
