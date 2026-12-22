'use client';

import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarDays } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  addCalendarDays,
  getCurrentDateInFlorida,
  getDayOfWeek,
  isFutureAppointment,
} from '@/features/appointments/dates';
import type {
  BookedAppointmentSlot,
  CustomerAppointment,
  ManageAppointmentResult,
  PublicTherapistSchedule,
} from '@/features/appointments/types';
import {
  rescheduleAppointmentSchema,
  type RescheduleAppointment,
} from '@/features/appointments/validators';
import { Link } from '@/i18n/navigation';
import { formatDate } from '@/lib/format-date';
import type { ErrorResponse } from '@/lib/types';

interface CustomerAppointmentsProps {
  appointments: CustomerAppointment[];
  schedules: PublicTherapistSchedule[];
}

interface AppointmentAction {
  appointment: CustomerAppointment;
  action: 'cancel' | 'reschedule';
}

export function CustomerAppointments({
  appointments: initialAppointments,
  schedules,
}: Readonly<CustomerAppointmentsProps>) {
  const t = useTranslations('CustomerAppointments');
  const locale = useLocale();
  const [appointments, setAppointments] = useState(initialAppointments);
  const [selectedAction, setSelectedAction] =
    useState<AppointmentAction | null>(null);
  const [bookedSlots, setBookedSlots] = useState<BookedAppointmentSlot[]>([]);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [isAvailabilityUnavailable, setIsAvailabilityUnavailable] =
    useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const form = useForm<RescheduleAppointment>({
    resolver: zodResolver(rescheduleAppointmentSchema),
    defaultValues: {
      appointmentDate: getCurrentDateInFlorida(),
      hour: 7,
    },
  });
  const { getValues, setValue } = form;
  const appointmentDateField = form.register('appointmentDate');
  const selectedDate = useWatch({
    control: form.control,
    name: 'appointmentDate',
  });

  const selectedDay = selectedDate ? getDayOfWeek(selectedDate) : 0;
  const selectedTherapistSchedule = schedules.find(
    (schedule) =>
      schedule.therapistId === selectedAction?.appointment.therapistId,
  );
  const availableHours = useMemo(() => {
    if (!selectedAction || !selectedDate || selectedDay === 0) return [];

    return (
      selectedTherapistSchedule?.slots
        .filter(
          (slot) =>
            slot.dayOfWeek === selectedDay &&
            slot.isAvailable &&
            isFutureAppointment(selectedDate, slot.hour) &&
            !bookedSlots.some(
              (bookedSlot) =>
                bookedSlot.therapistId ===
                  selectedAction.appointment.therapistId &&
                bookedSlot.appointmentDate === selectedDate &&
                bookedSlot.hour === slot.hour,
            ),
        )
        .map((slot) => slot.hour) ?? []
    );
  }, [
    bookedSlots,
    selectedAction,
    selectedDate,
    selectedDay,
    selectedTherapistSchedule,
  ]);

  useEffect(() => {
    if (selectedAction?.action !== 'reschedule' || !selectedDate) {
      return;
    }

    let isActive = true;
    const daysSinceMonday = selectedDay === 0 ? -6 : 1 - selectedDay;
    const weekStart = addCalendarDays(selectedDate, daysSinceMonday);

    const loadAvailability = async () => {
      try {
        const response = await fetch(
          `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
          { cache: 'no-store' },
        );
        if (!response.ok)
          throw new Error('Failed to load appointment availability');

        const currentBookedSlots: BookedAppointmentSlot[] =
          await response.json();
        if (isActive) setBookedSlots(currentBookedSlots);
      } catch (error) {
        if (isActive) {
          console.error('Error loading appointment availability:', error);
          setIsAvailabilityUnavailable(true);
        }
      } finally {
        if (isActive) setIsLoadingAvailability(false);
      }
    };

    void loadAvailability();
    return () => {
      isActive = false;
    };
  }, [selectedAction, selectedDate, selectedDay]);

  useEffect(() => {
    if (
      selectedAction?.action !== 'reschedule' ||
      isLoadingAvailability ||
      availableHours.length === 0
    ) {
      return;
    }

    if (!availableHours.includes(getValues('hour'))) {
      setValue('hour', availableHours[0], { shouldValidate: true });
    }
  }, [
    availableHours,
    getValues,
    isLoadingAvailability,
    selectedAction,
    setValue,
  ]);

  const formatAppointmentDate = (date: string) =>
    formatDate(new Date(`${date}T12:00:00.000Z`), locale, {
      withTime: false,
    });

  const closeDialog = () => {
    if (isSubmitting) return;
    setSelectedAction(null);
  };

  const applyAppointmentChange = async (
    change:
      { action: 'cancel' } | ({ action: 'reschedule' } & RescheduleAppointment),
  ) => {
    if (!selectedAction) return;

    setIsSubmitting(true);
    try {
      const response = await fetch(
        `/api/therapeutic-appointments/bookings/${selectedAction.appointment.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(change),
        },
      );

      if (!response.ok) {
        const errorResponse: ErrorResponse = await response.json();
        toast.error(
          errorResponse.errorCode === 'AppointmentSlotUnavailableError'
            ? t('slotUnavailable')
            : t('changeError'),
        );
        return;
      }

      const result: ManageAppointmentResult = await response.json();
      if (result.action === 'CANCELLED') {
        setAppointments((currentAppointments) =>
          currentAppointments.filter(
            (appointment) => appointment.id !== selectedAction.appointment.id,
          ),
        );
        toast.success(t('cancelled'));
      } else {
        setAppointments((currentAppointments) =>
          currentAppointments.map((appointment) =>
            appointment.id === selectedAction.appointment.id
              ? {
                  ...appointment,
                  id: result.appointmentId,
                  appointmentDate: result.appointmentDate,
                  hour: result.hour,
                }
              : appointment,
          ),
        );
        toast.success(t('rescheduled'));
      }

      window.dispatchEvent(new Event('notifications:refresh'));
      setSelectedAction(null);
    } catch (error) {
      console.error('Error updating customer appointment:', error);
      toast.error(t('changeError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openAction = (
    appointment: CustomerAppointment,
    action: 'cancel' | 'reschedule',
  ) => {
    setSelectedAction({ appointment, action });
    if (action === 'reschedule') {
      setBookedSlots([]);
      setIsLoadingAvailability(true);
      setIsAvailabilityUnavailable(false);
      form.reset({
        appointmentDate: appointment.appointmentDate,
        hour: appointment.hour,
      });
    }
  };

  const submitReschedule = form.handleSubmit(async (change) => {
    await applyAppointmentChange({ action: 'reschedule', ...change });
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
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
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">{t('empty')}</p>
            <Button variant="outline" asChild>
              <Link href="/therapeutic-appointments">{t('book')}</Link>
            </Button>
          </div>
        ) : (
          appointments.map((appointment) => (
            <article
              key={appointment.id}
              className="bg-card hover:bg-muted/30 flex flex-col justify-between gap-4 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <span className="bg-primary/10 text-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
                  <CalendarDays className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-medium">{appointment.therapistName}</h3>
                  <p className="text-muted-foreground text-sm">
                    {formatAppointmentDate(appointment.appointmentDate)} ·{' '}
                    {appointment.hour.toString().padStart(2, '0')}:00
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openAction(appointment, 'reschedule')}
                >
                  {t('reschedule')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openAction(appointment, 'cancel')}
                >
                  {t('cancel')}
                </Button>
              </div>
            </article>
          ))
        )}
      </CardContent>
      <Dialog
        open={selectedAction !== null}
        onOpenChange={(open) => {
          if (!open) closeDialog();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedAction?.action === 'cancel'
                ? t('cancelTitle')
                : t('rescheduleTitle')}
            </DialogTitle>
            <DialogDescription>
              {selectedAction?.action === 'cancel'
                ? t('cancelDescription')
                : t('rescheduleDescription')}
            </DialogDescription>
          </DialogHeader>
          {selectedAction?.action === 'cancel' ? (
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={closeDialog}
              >
                {t('keepAppointment')}
              </Button>
              <Button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  void applyAppointmentChange({ action: 'cancel' })
                }
              >
                {isSubmitting ? t('saving') : t('confirmCancel')}
              </Button>
            </DialogFooter>
          ) : (
            <form className="space-y-4" onSubmit={submitReschedule}>
              <div className="space-y-2">
                <label
                  htmlFor="reschedule-date"
                  className="text-sm font-medium"
                >
                  {t('date')}
                </label>
                <input
                  id="reschedule-date"
                  type="date"
                  min={getCurrentDateInFlorida()}
                  className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                  {...appointmentDateField}
                  onChange={(event) => {
                    void appointmentDateField.onChange(event);
                    setBookedSlots([]);
                    setIsLoadingAvailability(true);
                    setIsAvailabilityUnavailable(false);
                  }}
                />
                {form.formState.errors.appointmentDate && (
                  <p className="text-destructive text-sm" role="alert">
                    {t('invalidDate')}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="reschedule-hour"
                  className="text-sm font-medium"
                >
                  {t('time')}
                </label>
                <select
                  id="reschedule-hour"
                  className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm"
                  disabled={
                    isLoadingAvailability ||
                    isAvailabilityUnavailable ||
                    availableHours.length === 0
                  }
                  {...form.register('hour', { valueAsNumber: true })}
                >
                  {availableHours.length === 0 ? (
                    <option value={7}>{t('noAvailableTimes')}</option>
                  ) : (
                    availableHours.map((hour) => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, '0')}:00
                      </option>
                    ))
                  )}
                </select>
                {isLoadingAvailability && (
                  <p className="text-muted-foreground text-sm">
                    {t('loadingAvailability')}
                  </p>
                )}
                {isAvailabilityUnavailable && (
                  <p className="text-destructive text-sm" role="alert">
                    {t('availabilityError')}
                  </p>
                )}
                {!isLoadingAvailability &&
                  !isAvailabilityUnavailable &&
                  availableHours.length === 0 && (
                    <p className="text-muted-foreground text-sm">
                      {t('noAvailableTimes')}
                    </p>
                  )}
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSubmitting}
                  onClick={closeDialog}
                >
                  {t('close')}
                </Button>
                <Button
                  type="submit"
                  disabled={
                    isSubmitting ||
                    isLoadingAvailability ||
                    isAvailabilityUnavailable ||
                    availableHours.length === 0
                  }
                >
                  {isSubmitting ? t('saving') : t('confirmReschedule')}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
