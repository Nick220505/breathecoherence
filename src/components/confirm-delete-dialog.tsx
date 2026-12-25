import { useTransition } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';

interface ConfirmDeleteDialogProps extends React.ComponentProps<typeof Dialog> {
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

  return (
    <Dialog {...props}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={isPending}>
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={() => startTransition(onConfirm)}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Spinner className="mr-2" />
                {t('deleting')}
              </>
            ) : (
              t('confirmDelete')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
