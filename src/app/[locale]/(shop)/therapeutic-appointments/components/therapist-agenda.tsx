'use client';

import { useEffect, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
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
import type { ErrorResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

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
  const [loadedWeekStart, setLoadedWeekStart] = useState(
    getWeekStart(initialDate),
  );
  const [refreshCount, setRefreshCount] = useState(0);
  const [appointments, setAppointments] = useState(initialAppointments);
  const [slots, setSlots] = useState(initialSlots);
  const [isOutdated, setIsOutdated] = useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<TherapistAppointmentDetails | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null);
  const weekStart = getWeekStart(selectedDate);

  useEffect(() => {
    let isActive = true;
    let latestRequest = 0;

    const loadAgenda = async () => {
      const requestNumber = ++latestRequest;

      try {
        const [appointmentsResponse, slotsResponse] = await Promise.all([
          fetch(
            `/api/therapeutic-appointments/therapist-details?weekStart=${weekStart}`,
            { cache: 'no-store' },
          ),
          fetch(
            `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
            { cache: 'no-store' },
          ),
        ]);
        if (!appointmentsResponse.ok || !slotsResponse.ok)
          throw new Error('Failed to refresh the therapist agenda');

        const currentAppointments: TherapistAppointmentDetails[] =
          await appointmentsResponse.json();
        const currentSlots: ScheduledAppointmentSlot[] =
          await slotsResponse.json();
        if (isActive && requestNumber === latestRequest) {
          setAppointments(currentAppointments);
          setSlots(currentSlots);
          setLoadedWeekStart(weekStart);
          setIsOutdated(false);
        }
      } catch (error) {
        if (isActive && requestNumber === latestRequest) {
          console.error('Error refreshing the therapist agenda:', error);
          setIsOutdated(true);
        }
      }
    };

    const refreshVisibleAgenda = () => {
      if (document.visibilityState === 'visible') void loadAgenda();
    };

    void loadAgenda();
    const intervalId = window.setInterval(refreshVisibleAgenda, 10_000);
    window.addEventListener('appointments:refresh', refreshVisibleAgenda);
    document.addEventListener('visibilitychange', refreshVisibleAgenda);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
      window.removeEventListener('appointments:refresh', refreshVisibleAgenda);
      document.removeEventListener('visibilitychange', refreshVisibleAgenda);
    };
  }, [refreshCount, weekStart]);

  const isLoading = loadedWeekStart !== weekStart;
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

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatDay = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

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
        setRefreshCount((currentCount) => currentCount + 1);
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
        {isOutdated && (
          <p className="text-destructive text-sm" role="alert">
            {t('loadError')}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t('view')} className="flex gap-2">
            <Button
              variant={isDayView ? 'default' : 'outline'}
              size="sm"
              aria-pressed={isDayView}
              onClick={showDay}
            >
              {t('day')}
            </Button>
            <Button
              variant={isDayView ? 'outline' : 'default'}
              size="sm"
              aria-pressed={!isDayView}
              onClick={() => setView('WEEK')}
            >
              {t('week')}
            </Button>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedDate(getCurrentDateInFlorida())}
          >
            {t('today')}
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4">
          <Button
            variant="outline"
            size="icon"
            aria-label={isDayView ? t('previousDay') : t('previousWeek')}
            onClick={() =>
              setSelectedDate(addCalendarDays(selectedDate, -navigationDays))
            }
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="text-center" aria-live="polite">
            <p className="font-medium">
              {isDayView
                ? `${formatDay(selectedDate)}, ${formatDate(selectedDate)}`
                : `${formatDate(dates[0])} - ${formatDate(dates[dates.length - 1])}`}
            </p>
            <p className="text-muted-foreground text-sm">
              {t('appointmentCount', { count: appointmentCount })}
            </p>
          </div>
          <Button
            variant="outline"
            size="icon"
            aria-label={isDayView ? t('nextDay') : t('nextWeek')}
            onClick={() =>
              setSelectedDate(addCalendarDays(selectedDate, navigationDays))
            }
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <div
          aria-busy={isLoading}
          className={cn(
            'overflow-x-auto rounded-lg border transition-opacity',
            isLoading && 'pointer-events-none opacity-50',
          )}
        >
          <div
            className={cn('grid', !isDayView && 'min-w-[720px]')}
            style={{
              gridTemplateColumns: isDayView
                ? '5rem minmax(0, 1fr)'
                : `repeat(${dates.length + 1}, minmax(0, 1fr))`,
            }}
          >
            <div className="bg-muted border-b p-3" />
            {dates.map((date) => (
              <div
                key={date}
                className="bg-muted border-b border-l p-3 text-center font-medium"
              >
                <span className="block">{formatDay(date)}</span>
                <span className="text-muted-foreground text-sm">
                  {formatDate(date)}
                </span>
              </div>
            ))}
            {WORKING_HOURS.map((hour) => (
              <div key={hour} className="contents">
                <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                  {formatHour(hour)}
                </div>
                {dates.map((date) => {
                  const appointment = getAppointment(date, hour);
                  const status = getSlotStatus(date, hour);
                  const slotLabel = `${formatDay(date)} ${formatHour(hour)}`;
                  const cellClassName =
                    'border-b border-l p-3 text-center text-sm transition-colors';

                  if (appointment) {
                    return (
                      <button
                        key={date}
                        type="button"
                        aria-label={`${slotLabel}, ${appointment.customerName}`}
                        onClick={() => setSelectedAppointment(appointment)}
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
                        key={date}
                        type="button"
                        aria-label={`${slotLabel}, ${t('blocked')}`}
                        onClick={() =>
                          setSelectedSlot({ date, hour, isBlocked: true })
                        }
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
                        key={date}
                        type="button"
                        aria-label={`${slotLabel}, ${t('available')}`}
                        onClick={() =>
                          setSelectedSlot({ date, hour, isBlocked: false })
                        }
                        className={`${cellClassName} bg-green-500/80 text-white hover:bg-green-600`}
                      >
                        {t('available')}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={date}
                      className={`${cellClassName} text-muted-foreground`}
                    >
                      {t('unavailable')}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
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
