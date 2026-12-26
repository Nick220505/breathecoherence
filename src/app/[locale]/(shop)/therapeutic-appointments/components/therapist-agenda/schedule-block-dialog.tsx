'use client';

import { useLocale, useTranslations } from 'next-intl';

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
import { formatHour } from '@/features/appointments/dates';
import { formatCalendarDate } from '@/lib/format-date';

interface ScheduleBlockDialogProps extends ControlledDialogProps {
  date: string;
  hour: number;
  dayHours: number[];
  isBlocked: boolean;
  isSaving: boolean;
  onConfirm: (hours: number[]) => void;
}

export function ScheduleBlockDialog({
  date,
  hour,
  dayHours,
  isBlocked,
  isSaving,
  onConfirm,
  onOpenChange,
  ...props
}: Readonly<ScheduleBlockDialogProps>) {
  const t = useTranslations('ScheduleBlockDialog');
  const locale = useLocale();

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!isSaving) onOpenChange?.(open);
      }}
      {...props}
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
          {`${formatCalendarDate(date, locale, 'full')}, ${formatHour(hour)}`}
        </p>
        <DialogFooter className="sm:flex-wrap">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange?.(false)}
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
            {isSaving && <Spinner />}
            {isBlocked ? t('unblockHour') : t('blockHour')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
