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
  onCancelled: () => void;
}

export function CancelAppointmentDialog({
  appointment,
  isOpen,
  onClose,
  onCancelled,
}: Readonly<CancelAppointmentDialogProps>) {
  const t = useTranslations('CancelAppointmentDialog');
  const { isSaving, changeAppointment } = useAppointmentChange(appointment.id);

  const closeDialog = () => {
    if (!isSaving) onClose();
  };

  const confirmCancel = async () => {
    const { action } = await changeAppointment({ action: 'cancel' });

    if (action === 'CANCELLED') {
      toast.success(t('cancelled'));
      onCancelled();
    } else {
      toast.error(
        action === 'SLOT_UNAVAILABLE' ? t('slotUnavailable') : t('changeError'),
      );
    }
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
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => void confirmCancel()}
          >
            {isSaving && <Spinner />}
            {isSaving ? t('saving') : t('confirmCancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
