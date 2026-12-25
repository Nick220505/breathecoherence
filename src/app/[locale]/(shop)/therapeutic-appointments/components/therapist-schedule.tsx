'use client';

import { useEffect, useState, useTransition } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import {
  APPOINTMENT_PRICE_CENTS,
  WORKING_DAYS,
  WORKING_HOURS,
} from '@/features/appointments/constants';
import { addCalendarDays } from '@/features/appointments/dates';
import type {
  AppointmentBookingConfirmation,
  AppointmentSlot,
  ScheduledAppointmentSlot,
} from '@/features/appointments/types';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';
import { cn } from '@/lib/utils';

interface TherapistScheduleProps {
  therapistId: string;
  therapistName: string;
  isBookable: boolean;
  customerName: string | null;
  customerEmail: string | null;
  initialWeekStart: string;
  initialSlots: ScheduledAppointmentSlot[];
}

export function TherapistSchedule({
  therapistId,
  therapistName,
  isBookable,
  customerName,
  customerEmail,
  initialWeekStart,
  initialSlots,
}: Readonly<TherapistScheduleProps>) {
  const t = useTranslations('TherapistSchedule');
  const locale = useLocale();
  const [isBooking, startBooking] = useTransition();
  const [weekStart, setWeekStart] = useState(initialWeekStart);
  const [loadedWeekStart, setLoadedWeekStart] = useState(initialWeekStart);
  const [refreshCount, setRefreshCount] = useState(0);
  const [slots, setSlots] = useState(initialSlots);
  const [isAvailabilityUnavailable, setIsAvailabilityUnavailable] =
    useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AppointmentSlot | null>(
    null,
  );

  const isLoading = loadedWeekStart !== weekStart;
  const weekDates = WORKING_DAYS.map((day) =>
    addCalendarDays(weekStart, day - 1),
  );

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatShortDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatDay = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  useEffect(() => {
    let isActive = true;
    let latestRequest = 0;

    const loadSlots = async () => {
      const requestNumber = ++latestRequest;

      try {
        const response = await fetch(
          `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
          { cache: 'no-store' },
        );
        if (!response.ok) throw new Error('Failed to refresh availability');

        const currentSlots: ScheduledAppointmentSlot[] = await response.json();
        if (isActive && requestNumber === latestRequest) {
          setSlots(currentSlots);
          setLoadedWeekStart(weekStart);
          setIsAvailabilityUnavailable(false);
        }
      } catch (error) {
        if (isActive && requestNumber === latestRequest) {
          console.error('Error refreshing appointment availability:', error);
          setIsAvailabilityUnavailable(true);
        }
      }
    };

    void loadSlots();
    const intervalId = window.setInterval(() => void loadSlots(), 30_000);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [refreshCount, weekStart]);

  const confirmAppointment = () => {
    if (!selectedSlot) return;

    startBooking(async () => {
      try {
        const response = await fetch(
          `/api/therapeutic-appointments/bookings?locale=${locale}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(selectedSlot),
          },
        );

        if (!response.ok) {
          const errorResponse: ErrorResponse = await response.json();
          if (errorResponse.errorCode === 'AppointmentSlotUnavailableError') {
            toast.error(t('slotUnavailable'));
            setSelectedSlot(null);
            setRefreshCount((currentCount) => currentCount + 1);
          } else {
            toast.error(t('bookingError'));
          }
          return;
        }

        const confirmation: AppointmentBookingConfirmation =
          await response.json();
        setSlots((currentSlots) =>
          currentSlots.map((slot) =>
            slot.therapistId === therapistId &&
            slot.appointmentDate === confirmation.appointmentDate &&
            slot.hour === confirmation.hour
              ? { ...slot, status: 'BOOKED' }
              : slot,
          ),
        );
        setSelectedSlot(null);
        setRefreshCount((currentCount) => currentCount + 1);
        window.dispatchEvent(new Event('notifications:refresh'));
        toast.success(t('bookingConfirmed'));
      } catch (error) {
        console.error('Error booking therapeutic appointment:', error);
        toast.error(t('bookingError'));
      }
    });
  };

  return (
    <div className="space-y-6">
      {isAvailabilityUnavailable && (
        <p className="text-destructive text-sm" role="alert">
          {t('availabilityError')}
        </p>
      )}
      <p className="text-muted-foreground text-sm">{t('timezone')}</p>
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="outline"
          size="icon"
          aria-label={t('previousWeek')}
          disabled={weekStart <= initialWeekStart}
          onClick={() => setWeekStart(addCalendarDays(weekStart, -7))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-center font-medium">
          {formatDate(weekDates[0])} - {formatDate(weekDates[4])}
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('nextWeek')}
          onClick={() => setWeekStart(addCalendarDays(weekStart, 7))}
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
        <div className="grid min-w-[720px] grid-cols-6">
          <div className="bg-muted border-b p-3" />
          {weekDates.map((date) => (
            <div
              key={date}
              className="bg-muted border-b border-l p-3 text-center font-medium"
            >
              <span className="block">{formatDay(date)}</span>
              <span className="text-muted-foreground text-sm">
                {formatShortDate(date)}
              </span>
            </div>
          ))}
          {WORKING_HOURS.map((hour) => (
            <div key={hour} className="contents">
              <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                {`${hour.toString().padStart(2, '0')}:00`}
              </div>
              {WORKING_DAYS.map((day) => {
                const appointmentDate = weekDates[day - 1];
                const slotStatus = slots.find(
                  (slot) =>
                    slot.therapistId === therapistId &&
                    slot.appointmentDate === appointmentDate &&
                    slot.hour === hour,
                )?.status;
                const isAvailable = slotStatus === 'AVAILABLE';
                const cellClassName =
                  'border-b border-l p-3 text-center text-sm transition-colors';

                if (slotStatus === 'BOOKED') {
                  return (
                    <div
                      key={`${day}-${hour}`}
                      className={`${cellClassName} bg-muted text-muted-foreground`}
                    >
                      {t('occupied')}
                    </div>
                  );
                }

                if (isBookable && isAvailable) {
                  return (
                    <button
                      key={`${day}-${hour}`}
                      type="button"
                      aria-label={`${t(`days.${day}`)} ${hour}:00, ${t('available')}`}
                      disabled={isAvailabilityUnavailable}
                      onClick={() =>
                        setSelectedSlot({ therapistId, appointmentDate, hour })
                      }
                      className={`${cellClassName} bg-green-500/80 text-white hover:bg-green-600 disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      {t('available')}
                    </button>
                  );
                }

                return (
                  <div
                    key={`${day}-${hour}`}
                    className={`${cellClassName} ${
                      isAvailable
                        ? 'bg-green-500/80 text-white'
                        : 'bg-background'
                    }`}
                  >
                    {isAvailable ? t('available') : t('unavailable')}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <Dialog
        open={selectedSlot !== null}
        onOpenChange={(open) => {
          if (!open && !isBooking) setSelectedSlot(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmTitle')}</DialogTitle>
            <DialogDescription>
              {t('confirmDescription', { therapistName })}
            </DialogDescription>
          </DialogHeader>
          {selectedSlot && (
            <div className="space-y-2 text-sm">
              <p>{formatDate(selectedSlot.appointmentDate)}</p>
              <p>{selectedSlot.hour.toString().padStart(2, '0')}:00</p>
              <p>{customerName}</p>
              <p>{customerEmail}</p>
              <div className="border-primary bg-primary/10 rounded-md border-2 px-4 py-3 text-center">
                <p className="text-primary text-base font-bold">
                  {t('cashAppointmentFee', {
                    price: formatMoney(APPOINTMENT_PRICE_CENTS, locale),
                  })}
                </p>
                <p className="text-sm font-medium">{t('cashPaymentOnly')}</p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isBooking}
              onClick={() => setSelectedSlot(null)}
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              disabled={isBooking || isAvailabilityUnavailable}
              onClick={confirmAppointment}
            >
              {isBooking ? (
                <>
                  <Spinner className="mr-2" />
                  {t('confirming')}
                </>
              ) : (
                t('confirm')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
