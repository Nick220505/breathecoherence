'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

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
import type { UserSummary } from '@/features/users/types';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface ReactivateUserDialogProps extends React.ComponentProps<
  typeof Dialog
> {
  user: UserSummary;
}

export function ReactivateUserDialog({
  user,
  onOpenChange,
  ...props
}: Readonly<ReactivateUserDialogProps>) {
  const t = useTranslations('ReactivateUserDialog');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const reactivateUser = async () => {
    try {
      const { error } = await authClient.admin.unbanUser({ userId: user.id });

      if (error) {
        toast.error(
          error.code && t.has(`errors.${error.code}`)
            ? t(`errors.${error.code}`)
            : t('error'),
        );
        return;
      }

      toast.success(t('reactivatedTitle'), {
        description: t('reactivatedDescription', { name: user.name }),
      });
      startTransition(() => {
        router.refresh();
        onOpenChange?.(false);
      });
    } catch {
      toast.error(t('error'));
    }
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { name: user.name })}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={isPending}>
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            disabled={isPending}
            onClick={() => startTransition(reactivateUser)}
          >
            {isPending && <Spinner />}
            {isPending ? t('reactivating') : t('reactivate')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
