'use client';

import { startTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { UserSummary } from '@/features/users/types';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface DeleteUserDialogProps extends ControlledDialogProps {
  user: UserSummary;
}

export function DeleteUserDialog({
  user,
  onOpenChange,
  ...props
}: Readonly<DeleteUserDialogProps>) {
  const t = useTranslations('DeleteUserDialog');
  const router = useRouter();
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const handleDelete = async () => {
    try {
      const { error } = await sendConfirmed(() =>
        authClient.admin.removeUser({
          userId: user.id,
        }),
      );

      if (error) {
        toast.error(
          error.code && t.has(`errors.${error.code}`)
            ? t(`errors.${error.code}`)
            : t('error'),
        );
        return;
      }

      toast.success(t('deletedTitle'), {
        description: t('deletedDescription', { name: user.name }),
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
    <ConfirmDeleteDialog
      title={t('deleteConfirmTitle')}
      description={t('deleteConfirmDescription')}
      onConfirm={handleDelete}
      onOpenChange={onOpenChange}
      {...props}
    >
      <PasswordConfirmationDialog {...passwordDialog} />
    </ConfirmDeleteDialog>
  );
}
