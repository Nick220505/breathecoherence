import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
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
  MAX_UPCOMING_APPOINTMENTS,
} from '@/features/appointments/constants';
import { formatHour } from '@/features/appointments/dates';
import type {
  AppointmentBookingConfirmation,
  AppointmentSlot,
} from '@/features/appointments/types';
import { formatCalendarDate } from '@/lib/format-date';
import { formatMoney } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

interface BookingDialogProps extends ControlledDialogProps {
  slot: AppointmentSlot;
  therapistName: string;
  customerName: string | null;
  customerEmail: string | null;
  isUnavailable: boolean;
  onBooked: (confirmation: AppointmentBookingConfirmation) => void;
  onSlotTaken: () => void;
}

export function BookingDialog({
  slot,
  therapistName,
  customerName,
  customerEmail,
  isUnavailable,
  onBooked,
  onSlotTaken,
  onOpenChange,
  ...props
}: Readonly<BookingDialogProps>) {
  const t = useTranslations('BookingDialog');
  const locale = useLocale();
  const [isBooking, startBooking] = useTransition();

  const confirmAppointment = () => {
    startBooking(async () => {
      try {
        const response = await fetch(
          `/api/therapeutic-appointments/bookings?locale=${locale}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(slot),
          },
        );

        if (!response.ok) {
          const errorResponse: ErrorResponse = await response.json();
          if (errorResponse.errorCode === 'AppointmentSlotUnavailableError') {
            toast.error(t('slotUnavailable'));
            onSlotTaken();
          } else if (errorResponse.errorCode === 'TooManyAppointmentsError') {
            toast.error(
              t('tooManyAppointments', { count: MAX_UPCOMING_APPOINTMENTS }),
            );
          } else if (errorResponse.errorCode === 'TooManyRequestsError') {
            toast.error(t('tooManyRequests'));
          } else {
            toast.error(t('bookingError'));
          }
          return;
        }

        const confirmation: AppointmentBookingConfirmation =
          await response.json();
        onBooked(confirmation);
        window.dispatchEvent(new Event('notifications:refresh'));
        toast.success(t('bookingConfirmed'));
      } catch (error) {
        console.error('Error booking therapeutic appointment:', error);
        toast.error(t('bookingError'));
      }
    });
  };

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!isBooking) onOpenChange?.(open);
      }}
      {...props}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('confirmTitle')}</DialogTitle>
          <DialogDescription>
            {t('confirmDescription', { therapistName })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <div className="bg-primary/5 rounded-2xl p-5">
            <p className="font-heading text-xl font-medium">
              {formatCalendarDate(slot.appointmentDate, locale, 'full')}
            </p>
            <p className="text-brand font-heading text-3xl font-medium tabular-nums">
              {formatHour(slot.hour)}
            </p>
          </div>
          <div className="text-sm">
            <p className="font-medium">{customerName}</p>
            <p className="text-muted-foreground">{customerEmail}</p>
          </div>
          <div className="border-t pt-4">
            <p className="font-medium">
              {t('cashAppointmentFee', {
                price: formatMoney(APPOINTMENT_PRICE_CENTS, locale),
              })}
            </p>
            <p className="text-muted-foreground text-sm">
              {t('cashPaymentOnly')}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isBooking}
            onClick={() => onOpenChange?.(false)}
          >
            {t('cancel')}
          </Button>
          <Button
            type="button"
            disabled={isBooking || isUnavailable}
            onClick={confirmAppointment}
          >
            {isBooking ? (
              <>
                <Spinner />
                {t('confirming')}
              </>
            ) : (
              t('confirm')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
