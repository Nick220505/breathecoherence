import { useTransition } from 'react';
import { useTranslations } from 'next-intl';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';

interface ConfirmDeleteDialogProps extends ControlledDialogProps {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
  /** Another dialog that opens on top of this one. */
  children?: React.ReactNode;
}

export function ConfirmDeleteDialog({
  title,
  description,
  onConfirm,
  children,
  ...props
}: Readonly<ConfirmDeleteDialogProps>) {
  const t = useTranslations('ConfirmDeleteDialog');
  const [isPending, startTransition] = useTransition();

  return (
    <AlertDialog {...props}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {t('cancel')}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => startTransition(onConfirm)}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Spinner />
                {t('deleting')}
              </>
            ) : (
              t('confirmDelete')
            )}
          </Button>
        </AlertDialogFooter>
        {children}
      </AlertDialogContent>
    </AlertDialog>
  );
}
