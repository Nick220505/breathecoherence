'use client';

import { Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ScheduleBlockDialogProps {
  date: string;
  hour: number;
  dayHours: number[];
  isBlocked: boolean;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: (hours: number[]) => void;
}

export function ScheduleBlockDialog({
  date,
  hour,
  dayHours,
  isBlocked,
  isSaving,
  onClose,
  onConfirm,
}: Readonly<ScheduleBlockDialogProps>) {
  const t = useTranslations('ScheduleBlockDialog');
  const locale = useLocale();
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00.000Z`));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isBlocked ? t('unblockTitle') : t('blockTitle')}
          </DialogTitle>
          <DialogDescription>
            {isBlocked ? t('unblockDescription') : t('blockDescription')}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm font-medium">
          {`${formattedDate}, ${hour.toString().padStart(2, '0')}:00`}
        </p>
        <DialogFooter className="sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={onClose}
          >
            {t('cancel')}
          </Button>
          {dayHours.length > 1 && (
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onConfirm(dayHours)}
            >
              {isBlocked ? t('unblockDay') : t('blockDay')}
            </Button>
          )}
          <Button
            type="button"
            disabled={isSaving}
            onClick={() => onConfirm([hour])}
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isBlocked ? t('unblockHour') : t('blockHour')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
