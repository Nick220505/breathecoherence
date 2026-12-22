'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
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
import { APPOINTMENT_PRICE_CENTS } from '@/features/appointments/constants';
import {
  addCalendarDays,
  isFutureAppointment,
} from '@/features/appointments/dates';
import type {
  AppointmentBookingConfirmation,
  BookedAppointmentSlot,
  ScheduleSlot,
  TherapistAppointmentDetails,
} from '@/features/appointments/types';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

interface TherapistScheduleProps {
  therapistId: string;
  therapistName: string;
  initialSchedule: ScheduleSlot[];
  isEditable: boolean;
  isBookable: boolean;
  customerName: string | null;
  customerEmail: string | null;
  initialWeekStart: string;
  initialBookedSlots: BookedAppointmentSlot[];
  initialTherapistAppointments: TherapistAppointmentDetails[];
}

const days = [1, 2, 3, 4, 5, 6];
const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

export function TherapistSchedule({
  therapistId,
  therapistName,
  initialSchedule,
  isEditable,
  isBookable,
  customerName,
  customerEmail,
  initialWeekStart,
  initialBookedSlots,
  initialTherapistAppointments,
}: Readonly<TherapistScheduleProps>) {
  const t = useTranslations('TherapistSchedule');
  const locale = useLocale();
  const [isSaving, startSaving] = useTransition();
  const [isBooking, startBooking] = useTransition();
  const [weekOffset, setWeekOffset] = useState(0);
  const [bookedSlots, setBookedSlots] = useState(initialBookedSlots);
  const [therapistAppointments, setTherapistAppointments] = useState(
    initialTherapistAppointments,
  );
  const [isAvailabilityUnavailable, setIsAvailabilityUnavailable] =
    useState(false);
  const [
    areAppointmentDetailsUnavailable,
    setAreAppointmentDetailsUnavailable,
  ] = useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<BookedAppointmentSlot | null>(null);
  const [selectedTherapistAppointment, setSelectedTherapistAppointment] =
    useState<TherapistAppointmentDetails | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(
    () =>
      new Set(
        initialSchedule
          .filter((slot) => slot.isAvailable)
          .map((slot) => `${slot.dayOfWeek}-${slot.hour}`),
      ),
  );

  const slots = useMemo(
    () =>
      days.flatMap((dayOfWeek) =>
        hours.map((hour) => ({
          dayOfWeek,
          hour,
          isAvailable: selectedSlots.has(`${dayOfWeek}-${hour}`),
        })),
      ),
    [selectedSlots],
  );

  const weekStart = useMemo(
    () => addCalendarDays(initialWeekStart, weekOffset * 7),
    [initialWeekStart, weekOffset],
  );

  const weekDates = useMemo(() => {
    return days.map((dayIndex) => addCalendarDays(weekStart, dayIndex - 1));
  }, [weekStart]);

  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const formatDay = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T12:00:00.000Z`));

  const refreshBookedSlots = async () => {
    try {
      const response = await fetch(
        `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
        { cache: 'no-store' },
      );
      if (!response.ok) throw new Error('Failed to refresh availability');

      const currentBookedSlots: BookedAppointmentSlot[] = await response.json();
      setBookedSlots(currentBookedSlots);
      setIsAvailabilityUnavailable(false);
    } catch (error) {
      console.error('Error refreshing appointment availability:', error);
      setIsAvailabilityUnavailable(true);
    }
  };

  useEffect(() => {
    let isActive = true;
    let latestRequest = 0;

    const loadBookedSlots = async () => {
      const requestNumber = ++latestRequest;

      try {
        const response = await fetch(
          `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
          { cache: 'no-store' },
        );
        if (!response.ok) throw new Error('Failed to refresh availability');

        const currentBookedSlots: BookedAppointmentSlot[] =
          await response.json();
        if (isActive && requestNumber === latestRequest) {
          setBookedSlots(currentBookedSlots);
          setIsAvailabilityUnavailable(false);
        }
      } catch (error) {
        if (isActive && requestNumber === latestRequest) {
          console.error('Error refreshing appointment availability:', error);
          setIsAvailabilityUnavailable(true);
        }
      }

      if (isEditable) {
        try {
          const response = await fetch(
            `/api/therapeutic-appointments/therapist-details?weekStart=${weekStart}`,
            { cache: 'no-store' },
          );
          if (!response.ok)
            throw new Error('Failed to refresh therapist appointment details');

          const currentAppointments: TherapistAppointmentDetails[] =
            await response.json();
          if (isActive && requestNumber === latestRequest) {
            setTherapistAppointments(currentAppointments);
            setAreAppointmentDetailsUnavailable(false);
          }
        } catch (error) {
          if (isActive && requestNumber === latestRequest) {
            console.error(
              'Error refreshing therapist appointment details:',
              error,
            );
            setAreAppointmentDetailsUnavailable(true);
          }
        }
      }
    };

    void loadBookedSlots();
    const intervalId = window.setInterval(() => {
      void loadBookedSlots();
    }, 30_000);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [isEditable, weekStart]);

  const toggleSlot = (dayOfWeek: number, hour: number) => {
    setSelectedSlots((currentSlots) => {
      const nextSlots = new Set(currentSlots);
      const slotKey = `${dayOfWeek}-${hour}`;
      if (nextSlots.has(slotKey)) {
        nextSlots.delete(slotKey);
      } else {
        nextSlots.add(slotKey);
      }
      return nextSlots;
    });
  };

  const saveSchedule = () => {
    startSaving(async () => {
      try {
        const response = await fetch('/api/therapeutic-appointments/schedule', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slots }),
        });

        if (!response.ok) {
          const errorResponse: { error: string } = await response.json();
          throw new Error(errorResponse.error);
        }

        toast.success(t('saved'));
      } catch (error) {
        console.error('Error saving therapist schedule:', error);
        toast.error(t('saveError'));
      }
    });
  };

  const confirmAppointment = () => {
    if (!selectedAppointment) return;

    startBooking(async () => {
      try {
        const response = await fetch('/api/therapeutic-appointments/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            therapistId,
            appointmentDate: selectedAppointment.appointmentDate,
            hour: selectedAppointment.hour,
          }),
        });

        if (!response.ok) {
          const errorResponse: ErrorResponse = await response.json();
          if (errorResponse.errorCode === 'AppointmentSlotUnavailableError') {
            await refreshBookedSlots();
            throw new Error(t('slotUnavailable'));
          }
          throw new Error(t('bookingError'));
        }

        const confirmation: AppointmentBookingConfirmation =
          await response.json();
        setBookedSlots((currentSlots) => [
          ...currentSlots,
          {
            therapistId,
            appointmentDate: confirmation.appointmentDate,
            hour: confirmation.hour,
          },
        ]);
        setSelectedAppointment(null);
        window.dispatchEvent(new Event('notifications:refresh'));
        toast.success(t('bookingConfirmed'));
      } catch (error) {
        if (error instanceof Error && error.message === t('slotUnavailable')) {
          toast.error(error.message);
        } else {
          console.error('Error booking therapeutic appointment:', error);
          toast.error(t('bookingError'));
        }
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
      {isEditable && areAppointmentDetailsUnavailable && (
        <p className="text-destructive text-sm" role="alert">
          {t('appointmentDetailsError')}
        </p>
      )}
      <p className="text-muted-foreground text-sm">{t('timezone')}</p>
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="outline"
          size="icon"
          aria-label={t('previousWeek')}
          onClick={() => setWeekOffset((currentOffset) => currentOffset - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-center font-medium">
          {formatDate(weekDates[0])} - {formatDate(weekDates[5])}
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('nextWeek')}
          onClick={() => setWeekOffset((currentOffset) => currentOffset + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <div className="grid min-w-[720px] grid-cols-7">
          <div className="bg-muted border-b p-3" />
          {days.map((day, index) => (
            <div
              key={day}
              className="bg-muted border-b border-l p-3 text-center font-medium"
            >
              <span className="block">{formatDay(weekDates[index])}</span>
              <span className="text-muted-foreground text-sm">
                {formatDate(weekDates[index])}
              </span>
            </div>
          ))}
          {hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                {`${hour.toString().padStart(2, '0')}:00`}
              </div>
              {days.map((day) => {
                const isSelected = selectedSlots.has(`${day}-${hour}`);
                const appointmentDate = weekDates[day - 1];
                const isBooked = bookedSlots.some(
                  (bookedSlot) =>
                    bookedSlot.therapistId === therapistId &&
                    bookedSlot.appointmentDate === appointmentDate &&
                    bookedSlot.hour === hour,
                );
                const therapistAppointment = therapistAppointments.find(
                  (appointment) =>
                    appointment.appointmentDate === appointmentDate &&
                    appointment.hour === hour,
                );
                const isFutureSlot = isFutureAppointment(appointmentDate, hour);
                const isAvailable = isSelected && !isBooked && isFutureSlot;
                const cellClassName =
                  'border-b border-l p-3 text-center text-sm transition-colors';

                if (isBooked) {
                  if (isEditable && therapistAppointment) {
                    return (
                      <button
                        key={`${day}-${hour}`}
                        type="button"
                        aria-label={`${t(`days.${day}`)} ${hour}:00, ${t('occupied')}`}
                        onClick={() =>
                          setSelectedTherapistAppointment(therapistAppointment)
                        }
                        className={`${cellClassName} bg-muted text-muted-foreground hover:bg-accent`}
                      >
                        {t('occupied')}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={`${day}-${hour}`}
                      className={`${cellClassName} bg-muted text-muted-foreground`}
                    >
                      {t('occupied')}
                    </div>
                  );
                }

                if (isEditable) {
                  return (
                    <button
                      key={`${day}-${hour}`}
                      type="button"
                      aria-label={`${t(`days.${day}`)} ${hour}:00`}
                      aria-pressed={isSelected}
                      onClick={() => toggleSlot(day, hour)}
                      className={`${cellClassName} ${
                        isSelected
                          ? 'bg-green-500/80 text-white'
                          : 'bg-background hover:bg-muted'
                      }`}
                    >
                      {isSelected && <Check className="mx-auto h-4 w-4" />}
                    </button>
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
                        setSelectedAppointment({
                          therapistId,
                          appointmentDate,
                          hour,
                        })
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
      {isEditable && (
        <Button onClick={saveSchedule} disabled={isSaving}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t('saving')}
            </>
          ) : (
            t('save')
          )}
        </Button>
      )}
      <Dialog
        open={selectedAppointment !== null}
        onOpenChange={(open) => {
          if (!open && !isBooking) setSelectedAppointment(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('confirmTitle')}</DialogTitle>
            <DialogDescription>
              {t('confirmDescription', { therapistName })}
            </DialogDescription>
          </DialogHeader>
          {selectedAppointment && (
            <div className="space-y-2 text-sm">
              <p>{formatDate(selectedAppointment.appointmentDate)}</p>
              <p>{selectedAppointment.hour.toString().padStart(2, '0')}:00</p>
              <p>{customerName}</p>
              <p>{customerEmail}</p>
              <div className="border-primary bg-primary/10 rounded-md border-2 px-4 py-3 text-center">
                <p className="text-primary text-base font-bold">
                  {t('cashAppointmentFee', {
                    price: `${formatMoney(APPOINTMENT_PRICE_CENTS, 'en-US')} USD`,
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
              onClick={() => setSelectedAppointment(null)}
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
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('confirming')}
                </>
              ) : (
                t('confirm')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={selectedTherapistAppointment !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedTherapistAppointment(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('appointmentDetailsTitle')}</DialogTitle>
            <DialogDescription>
              {t('appointmentDetailsDescription')}
            </DialogDescription>
          </DialogHeader>
          {selectedTherapistAppointment && (
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">
                  {t('appointmentDateLabel')}
                </p>
                <p>
                  {formatDate(selectedTherapistAppointment.appointmentDate)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t('appointmentTimeLabel')}
                </p>
                <p>
                  {selectedTherapistAppointment.hour
                    .toString()
                    .padStart(2, '0')}
                  :00
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t('customerNameLabel')}
                </p>
                <p>{selectedTherapistAppointment.customerName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">
                  {t('customerEmailLabel')}
                </p>
                <p>{selectedTherapistAppointment.customerEmail}</p>
              </div>
              <div>
                <p className="text-muted-foreground">{t('statusLabel')}</p>
                <p>{t('occupied')}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
