import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import {
  formatHour,
  getCurrentDateInFlorida,
  getLastBookableDate,
} from '@/features/appointments/dates';
import type { CustomerAppointment } from '@/features/appointments/types';
import {
  rescheduleAppointmentSchema,
  type RescheduleAppointment,
} from '@/features/appointments/validators';

import { useAppointmentChange } from './use-appointment-change';
import { useAvailableHours } from './use-available-hours';

interface RescheduleAppointmentDialogProps {
  appointment: CustomerAppointment;
  isOpen: boolean;
  onClose: () => void;
  onRescheduled: (appointment: CustomerAppointment) => void;
}

export function RescheduleAppointmentDialog({
  appointment,
  isOpen,
  onClose,
  onRescheduled,
}: Readonly<RescheduleAppointmentDialogProps>) {
  const t = useTranslations('RescheduleAppointmentDialog');
  const form = useForm<RescheduleAppointment>({
    resolver: zodResolver(rescheduleAppointmentSchema),
    defaultValues: {
      appointmentDate: appointment.appointmentDate,
      hour: appointment.hour,
    },
  });
  const selectedDate = useWatch({
    control: form.control,
    name: 'appointmentDate',
  });
  const selectedHour = useWatch({ control: form.control, name: 'hour' });
  const { availableHours, isLoading, isUnavailable, clear, reload } =
    useAvailableHours(appointment.therapistId, selectedDate);
  const { isSaving, changeAppointment } = useAppointmentChange(appointment.id);
  const hasAvailableHour = availableHours.includes(selectedHour);

  const closeDialog = () => {
    if (!isSaving) onClose();
  };

  const submitReschedule = form.handleSubmit(async (change) => {
    const outcome = await changeAppointment({
      action: 'reschedule',
      ...change,
    });

    if (outcome.action === 'RESCHEDULED') {
      toast.success(t('rescheduled'));
      onRescheduled({
        ...appointment,
        id: outcome.appointmentId,
        appointmentDate: outcome.appointmentDate,
        hour: outcome.hour,
      });
    } else if (outcome.action === 'SLOT_UNAVAILABLE') {
      toast.error(t('slotUnavailable'));
      reload();
    } else {
      toast.error(t('changeError'));
    }
  });

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeDialog();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rescheduleTitle')}</DialogTitle>
          <DialogDescription>{t('rescheduleDescription')}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submitReschedule}>
          <FieldGroup>
            <Controller
              control={form.control}
              name="appointmentDate"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="reschedule-date">{t('date')}</FieldLabel>
                  <Input
                    {...field}
                    id="reschedule-date"
                    type="date"
                    min={getCurrentDateInFlorida()}
                    max={getLastBookableDate()}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid ? 'reschedule-date-error' : undefined
                    }
                    onChange={(event) => {
                      field.onChange(event);
                      if (event.target.value) reload();
                      else clear();
                    }}
                  />
                  {fieldState.invalid && (
                    <FieldError id="reschedule-date-error">
                      {t('invalidDate')}
                    </FieldError>
                  )}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="hour"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="reschedule-hour">{t('time')}</FieldLabel>
                  <NativeSelect
                    {...field}
                    id="reschedule-hour"
                    disabled={
                      isLoading || isUnavailable || availableHours.length === 0
                    }
                    value={hasAvailableHour ? field.value : ''}
                    onChange={(event) =>
                      field.onChange(Number(event.target.value))
                    }
                  >
                    {!hasAvailableHour && (
                      <NativeSelectOption value="" disabled>
                        {availableHours.length === 0
                          ? t('noAvailableTimes')
                          : t('chooseTime')}
                      </NativeSelectOption>
                    )}
                    {availableHours.map((hour) => (
                      <NativeSelectOption key={hour} value={hour}>
                        {formatHour(hour)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                  {isLoading && (
                    <FieldDescription className="flex items-center gap-2">
                      <Spinner />
                      {t('loadingAvailability')}
                    </FieldDescription>
                  )}
                  {isUnavailable && (
                    <FieldError>{t('availabilityError')}</FieldError>
                  )}
                  {!isLoading &&
                    !isUnavailable &&
                    availableHours.length === 0 && (
                      <FieldDescription>
                        {t('noAvailableTimes')}
                      </FieldDescription>
                    )}
                </Field>
              )}
            />
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={closeDialog}
            >
              {t('close')}
            </Button>
            <Button
              type="submit"
              disabled={
                isSaving || isLoading || isUnavailable || !hasAvailableHour
              }
            >
              {isSaving && <Spinner />}
              {isSaving ? t('saving') : t('confirmReschedule')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
