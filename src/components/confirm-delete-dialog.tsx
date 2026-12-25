import { useRef, useTransition } from 'react';
import { useTranslations } from 'next-intl';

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

interface ConfirmDeleteDialogProps extends React.ComponentProps<
  typeof AlertDialog
> {
  title: string;
  description: string;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteDialog({
  title,
  description,
  onConfirm,
  ...props
}: Readonly<ConfirmDeleteDialogProps>) {
  const t = useTranslations('ConfirmDeleteDialog');
  const [isPending, startTransition] = useTransition();
  const openerRef = useRef<Element>(null);

  return (
    <AlertDialog {...props}>
      <AlertDialogContent
        onOpenAutoFocus={() => {
          openerRef.current = document.activeElement;
        }}
        onCloseAutoFocus={(event) => {
          if (openerRef.current instanceof HTMLElement) {
            event.preventDefault();
            openerRef.current.focus();
          }
        }}
      >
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
