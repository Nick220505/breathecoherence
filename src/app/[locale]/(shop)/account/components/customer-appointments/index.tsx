'use client';

import { useState } from 'react';
import { CalendarDays, CalendarX } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from '@/components/ui/empty';
import type { CustomerAppointment } from '@/features/appointments/types';
import { Link } from '@/i18n/navigation';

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
  appointments: initialAppointments,
}: Readonly<CustomerAppointmentsProps>) {
  const t = useTranslations('CustomerAppointments');
  const [appointments, setAppointments] = useState(initialAppointments);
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

  const removeAppointment = (cancelledAppointment: CustomerAppointment) => {
    setAppointments((currentAppointments) =>
      currentAppointments.filter(({ id }) => id !== cancelledAppointment.id),
    );
    closeDialog();
  };

  const replaceAppointment = (
    previousAppointment: CustomerAppointment,
    newAppointment: CustomerAppointment,
  ) => {
    setAppointments((currentAppointments) =>
      currentAppointments.map((appointment) =>
        appointment.id === previousAppointment.id
          ? newAppointment
          : appointment,
      ),
    );
    closeDialog();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="bg-warning text-warning-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
              <CalendarDays className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <CardTitle>{t('title')}</CardTitle>
              <CardDescription>{t('description')}</CardDescription>
            </div>
          </div>
          <span className="bg-muted text-muted-foreground rounded-full px-3 py-1 text-xs font-medium">
            {t('appointmentCount', { count: appointments.length })}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {appointments.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CalendarX />
              </EmptyMedia>
              <EmptyDescription>{t('empty')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                href="/therapeutic-appointments"
                className={buttonVariants({ variant: 'outline' })}
              >
                {t('book')}
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          appointments.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              onReschedule={() => openAction(appointment, 'reschedule')}
              onCancel={() => openAction(appointment, 'cancel')}
            />
          ))
        )}
      </CardContent>
      {selectedAction?.action === 'cancel' && (
        <CancelAppointmentDialog
          key={openCount}
          appointment={selectedAction.appointment}
          isOpen={isDialogOpen}
          onClose={closeDialog}
          onCancelled={() => removeAppointment(selectedAction.appointment)}
        />
      )}
      {selectedAction?.action === 'reschedule' && (
        <RescheduleAppointmentDialog
          key={openCount}
          appointment={selectedAction.appointment}
          isOpen={isDialogOpen}
          onClose={closeDialog}
          onRescheduled={(newAppointment) =>
            replaceAppointment(selectedAction.appointment, newAppointment)
          }
        />
      )}
    </Card>
  );
}
