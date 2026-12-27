import { useTranslations } from 'next-intl';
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
import type { CustomerAppointment } from '@/features/appointments/types';

import { useAppointmentChange } from './use-appointment-change';

interface CancelAppointmentDialogProps {
  appointment: CustomerAppointment;
  isOpen: boolean;
  onClose: () => void;
}

export function CancelAppointmentDialog({
  appointment,
  isOpen,
  onClose,
}: Readonly<CancelAppointmentDialogProps>) {
  const t = useTranslations('CancelAppointmentDialog');
  const { isSaving, changeAppointment } = useAppointmentChange(
    appointment.id,
    onClose,
  );

  const closeDialog = () => {
    if (!isSaving) onClose();
  };

  const confirmCancel = () => {
    changeAppointment({ action: 'cancel' }, (outcome) => {
      if (outcome === 'CANCELLED') toast.success(t('cancelled'));
      else if (outcome === 'SLOT_UNAVAILABLE')
        toast.error(t('slotUnavailable'));
      else if (outcome === 'TOO_MANY_REQUESTS')
        toast.error(t('tooManyRequests'));
      else toast.error(t('changeError'));
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) closeDialog();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('cancelTitle')}</DialogTitle>
          <DialogDescription>{t('cancelDescription')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={closeDialog}
          >
            {t('keepAppointment')}
          </Button>
          <Button type="button" disabled={isSaving} onClick={confirmCancel}>
            {isSaving ? (
              <>
                <Spinner />
                {t('saving')}
              </>
            ) : (
              t('confirmCancel')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
