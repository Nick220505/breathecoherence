'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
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
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { UserSummary } from '@/features/users/types';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface ReactivateUserDialogProps extends ControlledDialogProps {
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
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const reactivateUser = async () => {
    try {
      const { error } = await sendConfirmed(() =>
        authClient.admin.unbanUser({ userId: user.id }),
      );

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
          <DialogClose
            render={<Button variant="outline" disabled={isPending} />}
          >
            {t('cancel')}
          </DialogClose>
          <Button
            disabled={isPending}
            onClick={() => startTransition(reactivateUser)}
          >
            {isPending ? (
              <>
                <Spinner />
                {t('reactivating')}
              </>
            ) : (
              t('reactivate')
            )}
          </Button>
        </DialogFooter>
        <PasswordConfirmationDialog {...passwordDialog} />
      </DialogContent>
    </Dialog>
  );
}
