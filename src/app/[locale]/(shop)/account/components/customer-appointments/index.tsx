'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import type { CustomerAppointment } from '@/features/appointments/types';
import { Link } from '@/i18n/navigation';

import { AccountSection } from '../account-section';
import { AppointmentCard } from './appointment-card';
import { CancelAppointmentDialog } from './cancel-appointment-dialog';
import { RescheduleAppointmentDialog } from './reschedule-appointment-dialog';

interface CustomerAppointmentsProps {
  appointments: CustomerAppointment[];
}

interface AppointmentAction {
  appointment: CustomerAppointment;
  action: 'cancel' | 'reschedule';
}

export function CustomerAppointments({
  appointments,
}: Readonly<CustomerAppointmentsProps>) {
  const t = useTranslations('CustomerAppointments');
  const [selectedAction, setSelectedAction] =
    useState<AppointmentAction | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);

  const openAction = (
    appointment: CustomerAppointment,
    action: AppointmentAction['action'],
  ) => {
    setSelectedAction({ appointment, action });
    setOpenCount((currentCount) => currentCount + 1);
    setIsDialogOpen(true);
  };

  const closeDialog = () => setIsDialogOpen(false);

  return (
    <AccountSection title={t('title')} description={t('description')}>
      {appointments.length === 0 ? (
        <div className="bg-muted/60 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
          <p className="text-muted-foreground">{t('empty')}</p>
          <Link href="/therapeutic-appointments" className={buttonVariants()}>
            {t('book')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              onReschedule={() => openAction(appointment, 'reschedule')}
              onCancel={() => openAction(appointment, 'cancel')}
            />
          ))}
        </div>
      )}
      {selectedAction?.action === 'cancel' && (
        <CancelAppointmentDialog
          key={openCount}
          appointment={selectedAction.appointment}
          isOpen={isDialogOpen}
          onClose={closeDialog}
        />
      )}
      {selectedAction?.action === 'reschedule' && (
        <RescheduleAppointmentDialog
          key={openCount}
          appointment={selectedAction.appointment}
          isOpen={isDialogOpen}
          onClose={closeDialog}
        />
      )}
    </AccountSection>
  );
}
