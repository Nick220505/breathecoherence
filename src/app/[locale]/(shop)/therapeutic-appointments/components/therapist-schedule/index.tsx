'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { FormError } from '@/components/form-error';
import { useDialogItem } from '@/components/use-dialog-item';
import { WORKING_DAYS } from '@/features/appointments/constants';
import { addCalendarDays } from '@/features/appointments/dates';
import type {
  AppointmentBookingConfirmation,
  AppointmentSlot,
  ScheduledAppointmentSlot,
} from '@/features/appointments/types';
import { formatCalendarDate } from '@/lib/format-date';
import { cn } from '@/lib/utils';

import { CalendarNavigation } from '../calendar-navigation';
import { usePolledWeek } from '../use-polled-week';
import { BookingDialog } from './booking-dialog';
import { ScheduleDay } from './schedule-day';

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

const loadWeekSlots = async (
  weekStart: string,
  signal: AbortSignal,
): Promise<ScheduledAppointmentSlot[]> => {
  const response = await fetch(
    `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
    { cache: 'no-store', signal },
  );
  if (!response.ok) throw new Error('Failed to refresh availability');

  const slots: ScheduledAppointmentSlot[] = await response.json();
  return slots;
};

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
  const booking = useDialogItem<AppointmentSlot>();
  const {
    week: slots,
    setWeek: setSlots,
    isLoading,
    hasError: isUnavailable,
    refresh,
  } = usePolledWeek({
    weekStart,
    initialWeekStart,
    initialWeek: initialSlots,
    intervalMilliseconds: 30_000,
    loadWeek: loadWeekSlots,
  });

  const openSlots = slots.filter(
    (slot) => slot.therapistId === therapistId && slot.status === 'AVAILABLE',
  );
  const weekDays = WORKING_DAYS.map((day) => {
    const date = addCalendarDays(weekStart, day - 1);
    const hours = openSlots
      .filter((slot) => slot.appointmentDate === date)
      .map(({ hour }) => hour)
      .toSorted((firstHour, secondHour) => firstHour - secondHour);

    return { date, hours };
  });

  const closeAndRefresh = () => {
    booking.close();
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
    <section className="bg-card space-y-6 rounded-3xl border p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-medium">{therapistName}</h2>
        <CalendarNavigation
          previousLabel={t('previousWeek')}
          nextLabel={t('nextWeek')}
          isPreviousDisabled={weekStart <= initialWeekStart}
          isNextDisabled={addCalendarDays(weekStart, 7) > lastBookableDate}
          onPrevious={() => setWeekStart(addCalendarDays(weekStart, -7))}
          onNext={() => setWeekStart(addCalendarDays(weekStart, 7))}
        >
          <p className="text-center font-medium" aria-live="polite">
            {formatCalendarDate(weekDays[0].date, locale)} -{' '}
            {formatCalendarDate(weekDays[4].date, locale)}
          </p>
        </CalendarNavigation>
      </div>
      {isUnavailable && <FormError message={t('availabilityError')} />}
      <ul
        aria-busy={isLoading}
        className={cn(
          'grid transition-opacity max-md:divide-y md:grid-cols-5 md:gap-3',
          isLoading && 'pointer-events-none opacity-50',
        )}
      >
        {weekDays.map(({ date, hours }) => (
          <ScheduleDay
            key={date}
            date={date}
            hours={hours}
            isBookable={isBookable}
            isDisabled={isUnavailable}
            onSelect={(hour) =>
              booking.show({ therapistId, appointmentDate: date, hour })
            }
          />
        ))}
      </ul>
      {booking.item && (
        <BookingDialog
          slot={booking.item}
          therapistName={therapistName}
          customerName={customerName}
          customerEmail={customerEmail}
          isUnavailable={isUnavailable}
          onBooked={showBooking}
          onSlotTaken={closeAndRefresh}
          {...booking.dialogProps}
        />
      )}
    </section>
  );
}
