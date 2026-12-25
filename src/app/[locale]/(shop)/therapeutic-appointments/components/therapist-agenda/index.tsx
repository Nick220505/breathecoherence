'use client';

import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { WORKING_DAYS, WORKING_HOURS } from '@/features/appointments/constants';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getDayOfWeek,
  getWeekStart,
} from '@/features/appointments/dates';
import type {
  ScheduledAppointmentSlot,
  TherapistAppointmentDetails,
} from '@/features/appointments/types';
import type { UpdateScheduleBlocks } from '@/features/appointments/validators';
import { formatCalendarDate, formatWeekday } from '@/lib/format-date';
import type { ErrorResponse } from '@/lib/types';

import { CalendarGrid } from '../calendar-grid';
import { CalendarNavigation } from '../calendar-navigation';
import { usePolledWeek } from '../use-polled-week';
import { AgendaSlot } from './agenda-slot';
import { AgendaToolbar } from './agenda-toolbar';
import { AppointmentDetailsDialog } from './appointment-details-dialog';
import { ScheduleBlockDialog } from './schedule-block-dialog';

interface TherapistAgendaProps {
  therapistId: string;
  initialDate: string;
  initialSlots: ScheduledAppointmentSlot[];
  initialAppointments: TherapistAppointmentDetails[];
}

interface SelectedSlot {
  date: string;
  hour: number;
  isBlocked: boolean;
}

interface AgendaWeek {
  appointments: TherapistAppointmentDetails[];
  slots: ScheduledAppointmentSlot[];
}

const loadAgendaWeek = async (
  weekStart: string,
  signal: AbortSignal,
): Promise<AgendaWeek> => {
  const [appointmentsResponse, slotsResponse] = await Promise.all([
    fetch(
      `/api/therapeutic-appointments/therapist-details?weekStart=${weekStart}`,
      { cache: 'no-store', signal },
    ),
    fetch(`/api/therapeutic-appointments/availability?weekStart=${weekStart}`, {
      cache: 'no-store',
      signal,
    }),
  ]);
  if (!appointmentsResponse.ok || !slotsResponse.ok)
    throw new Error('Failed to refresh the therapist agenda');

  const appointments: TherapistAppointmentDetails[] =
    await appointmentsResponse.json();
  const slots: ScheduledAppointmentSlot[] = await slotsResponse.json();

  return { appointments, slots };
};

export function TherapistAgenda({
  therapistId,
  initialDate,
  initialSlots,
  initialAppointments,
}: Readonly<TherapistAgendaProps>) {
  const t = useTranslations('TherapistAgenda');
  const locale = useLocale();
  const [isSavingBlocks, startSavingBlocks] = useTransition();
  const [view, setView] = useState<'DAY' | 'WEEK'>('WEEK');
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedAppointment, setSelectedAppointment] =
    useState<TherapistAppointmentDetails | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const weekStart = getWeekStart(selectedDate);

  const { week, isLoading, hasError, refresh } = usePolledWeek({
    weekStart,
    initialWeekStart: getWeekStart(initialDate),
    initialWeek: { appointments: initialAppointments, slots: initialSlots },
    intervalMilliseconds: 10_000,
    loadWeek: loadAgendaWeek,
  });
  const { appointments, slots } = week;

  useEffect(() => {
    window.addEventListener('appointments:refresh', refresh);
    return () => window.removeEventListener('appointments:refresh', refresh);
  }, [refresh]);

  const isDayView = view === 'DAY';
  const navigationDays = isDayView ? 1 : 7;
  const weekDates = Array.from({ length: 7 }, (_, dayIndex) =>
    addCalendarDays(weekStart, dayIndex),
  ).filter(
    (date) =>
      WORKING_DAYS.includes(getDayOfWeek(date)) ||
      appointments.some((appointment) => appointment.appointmentDate === date),
  );
  const dates = isDayView ? [selectedDate] : weekDates;
  const appointmentCount = appointments.filter((appointment) =>
    dates.includes(appointment.appointmentDate),
  ).length;

  const getAppointment = (date: string, hour: number) =>
    appointments.find(
      (appointment) =>
        appointment.appointmentDate === date && appointment.hour === hour,
    );

  const getSlotStatus = (date: string, hour: number) =>
    slots.find(
      (slot) =>
        slot.therapistId === therapistId &&
        slot.appointmentDate === date &&
        slot.hour === hour,
    )?.status;

  const showDay = () => {
    setView('DAY');
    if (selectedDate === initialDate)
      setSelectedDate(getCurrentDateInFlorida());
  };

  const saveBlocks = (hours: number[]) => {
    if (!selectedSlot) return;

    const scheduleBlocks: UpdateScheduleBlocks = {
      blockDate: selectedSlot.date,
      hours,
      isBlocked: !selectedSlot.isBlocked,
    };

    startSavingBlocks(async () => {
      try {
        const response = await fetch('/api/therapeutic-appointments/blocks', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(scheduleBlocks),
        });

        if (response.ok) {
          toast.success(
            scheduleBlocks.isBlocked ? t('blockSaved') : t('blockRemoved'),
          );
        } else {
          const errorResponse: ErrorResponse = await response.json();
          toast.error(
            errorResponse.errorCode === 'ScheduleBlockNotAllowedError'
              ? t('blockNotAllowed')
              : t('blockError'),
          );
        }
      } catch (error) {
        console.error('Error updating therapist schedule blocks:', error);
        toast.error(t('blockError'));
      } finally {
        setSelectedSlot(null);
        refresh();
      }
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasError && (
          <p className="text-destructive text-sm" role="alert">
            {t('loadError')}
          </p>
        )}
        <AgendaToolbar
          isDayView={isDayView}
          onDaySelect={showDay}
          onWeekSelect={() => setView('WEEK')}
          onTodaySelect={() => setSelectedDate(getCurrentDateInFlorida())}
        />
        <CalendarNavigation
          previousLabel={isDayView ? t('previousDay') : t('previousWeek')}
          nextLabel={isDayView ? t('nextDay') : t('nextWeek')}
          onPrevious={() =>
            setSelectedDate(addCalendarDays(selectedDate, -navigationDays))
          }
          onNext={() =>
            setSelectedDate(addCalendarDays(selectedDate, navigationDays))
          }
        >
          <div className="text-center" aria-live="polite">
            <p className="font-medium">
              {isDayView
                ? `${formatWeekday(selectedDate, locale)}, ${formatCalendarDate(selectedDate, locale, 'long')}`
                : `${formatCalendarDate(dates[0], locale, 'long')} - ${formatCalendarDate(dates[dates.length - 1], locale, 'long')}`}
            </p>
            <p className="text-muted-foreground text-sm">
              {t('appointmentCount', { count: appointmentCount })}
            </p>
          </div>
        </CalendarNavigation>
        <CalendarGrid
          dates={dates}
          isLoading={isLoading}
          renderSlot={(date, hour) => (
            <AgendaSlot
              date={date}
              hour={hour}
              status={getSlotStatus(date, hour)}
              appointment={getAppointment(date, hour)}
              isDayView={isDayView}
              onAppointmentSelect={setSelectedAppointment}
              onHourSelect={(isBlocked) =>
                setSelectedSlot({ date, hour, isBlocked })
              }
            />
          )}
        />
      </CardContent>
      {selectedAppointment && (
        <AppointmentDetailsDialog
          appointment={selectedAppointment}
          onClose={() => setSelectedAppointment(null)}
        />
      )}
      {selectedSlot && (
        <ScheduleBlockDialog
          date={selectedSlot.date}
          hour={selectedSlot.hour}
          dayHours={WORKING_HOURS.filter(
            (hour) =>
              getSlotStatus(selectedSlot.date, hour) ===
              (selectedSlot.isBlocked ? 'BLOCKED' : 'AVAILABLE'),
          )}
          isBlocked={selectedSlot.isBlocked}
          isSaving={isSavingBlocks}
          onClose={() => setSelectedSlot(null)}
          onConfirm={saveBlocks}
        />
      )}
    </Card>
  );
}
