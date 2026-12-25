import { useTransition } from 'react';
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

interface BookingDialogProps {
  slot: AppointmentSlot | null;
  therapistName: string;
  customerName: string | null;
  customerEmail: string | null;
  isUnavailable: boolean;
  onClose: () => void;
  onBooked: (confirmation: AppointmentBookingConfirmation) => void;
  onSlotTaken: () => void;
}

export function BookingDialog({
  slot,
  therapistName,
  customerName,
  customerEmail,
  isUnavailable,
  onClose,
  onBooked,
  onSlotTaken,
}: Readonly<BookingDialogProps>) {
  const t = useTranslations('BookingDialog');
  const locale = useLocale();
  const [isBooking, startBooking] = useTransition();

  const confirmAppointment = () => {
    if (!slot) return;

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
      open={slot !== null}
      onOpenChange={(open) => {
        if (!open && !isBooking) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('confirmTitle')}</DialogTitle>
          <DialogDescription>
            {t('confirmDescription', { therapistName })}
          </DialogDescription>
        </DialogHeader>
        {slot && (
          <div className="space-y-2 text-sm">
            <p>{formatCalendarDate(slot.appointmentDate, locale, 'full')}</p>
            <p>{formatHour(slot.hour)}</p>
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
            onClick={onClose}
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
  );
}
