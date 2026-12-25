'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { WORKING_DAYS } from '@/features/appointments/constants';
import { addCalendarDays } from '@/features/appointments/dates';
import type {
  AppointmentBookingConfirmation,
  AppointmentSlot,
  ScheduledAppointmentSlot,
} from '@/features/appointments/types';
import { formatCalendarDate } from '@/lib/format-date';

import { CalendarGrid } from '../calendar-grid';
import { CalendarNavigation } from '../calendar-navigation';
import { BookingDialog } from './booking-dialog';
import { ScheduleSlot } from './schedule-slot';
import { useWeekSlots } from './use-week-slots';

interface TherapistScheduleProps {
  therapistId: string;
  therapistName: string;
  isBookable: boolean;
  customerName: string | null;
  customerEmail: string | null;
  initialWeekStart: string;
  lastBookableDate: string;
  initialSlots: ScheduledAppointmentSlot[];
}

export function TherapistSchedule({
  therapistId,
  therapistName,
  isBookable,
  customerName,
  customerEmail,
  initialWeekStart,
  lastBookableDate,
  initialSlots,
}: Readonly<TherapistScheduleProps>) {
  const t = useTranslations('TherapistSchedule');
  const locale = useLocale();
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [selectedSlot, setSelectedSlot] = useState<AppointmentSlot | null>(
    null,
  );
  const { slots, isLoading, isUnavailable, setSlots, refresh } = useWeekSlots({
    weekStart,
    initialWeekStart,
    initialSlots,
  });

  const weekDates = WORKING_DAYS.map((day) =>
    addCalendarDays(weekStart, day - 1),
  );

  const getSlotStatus = (date: string, hour: number) =>
    slots.find(
      (slot) =>
        slot.therapistId === therapistId &&
        slot.appointmentDate === date &&
        slot.hour === hour,
    )?.status;

  const closeAndRefresh = () => {
    setSelectedSlot(null);
    refresh();
  };

  const showBooking = (confirmation: AppointmentBookingConfirmation) => {
    setSlots((currentSlots) =>
      currentSlots.map((slot) =>
        slot.therapistId === therapistId &&
        slot.appointmentDate === confirmation.appointmentDate &&
        slot.hour === confirmation.hour
          ? { ...slot, status: 'BOOKED' }
          : slot,
      ),
    );
    closeAndRefresh();
  };

  return (
    <div className="space-y-6">
      {isUnavailable && (
        <p className="text-destructive text-sm" role="alert">
          {t('availabilityError')}
        </p>
      )}
      <p className="text-muted-foreground text-sm">{t('timezone')}</p>
      <CalendarNavigation
        previousLabel={t('previousWeek')}
        nextLabel={t('nextWeek')}
        isPreviousDisabled={weekStart <= initialWeekStart}
        isNextDisabled={addCalendarDays(weekStart, 7) > lastBookableDate}
        onPrevious={() => setWeekStart(addCalendarDays(weekStart, -7))}
        onNext={() => setWeekStart(addCalendarDays(weekStart, 7))}
      >
        <p className="text-center font-medium">
          {formatCalendarDate(weekStart, locale, 'full')} -{' '}
          {formatCalendarDate(addCalendarDays(weekStart, 4), locale, 'full')}
        </p>
      </CalendarNavigation>
      <CalendarGrid
        dates={weekDates}
        isLoading={isLoading}
        renderSlot={(appointmentDate, hour) => (
          <ScheduleSlot
            date={appointmentDate}
            hour={hour}
            status={getSlotStatus(appointmentDate, hour)}
            isBookable={isBookable}
            isDisabled={isUnavailable}
            onSelect={() =>
              setSelectedSlot({ therapistId, appointmentDate, hour })
            }
          />
        )}
      />
      <BookingDialog
        slot={selectedSlot}
        therapistName={therapistName}
        customerName={customerName}
        customerEmail={customerEmail}
        isUnavailable={isUnavailable}
        onClose={() => setSelectedSlot(null)}
        onBooked={showBooking}
        onSlotTaken={closeAndRefresh}
      />
    </div>
  );
}
