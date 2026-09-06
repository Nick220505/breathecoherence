'use client';

import { useTransition } from 'react';
import { Loader2 } from 'lucide-react';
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
import type { UserSummary } from '@/features/user/validators';
import type { User } from '@/features/user/schema';
import type { ErrorResponse } from '@/lib/types';

interface DeleteUserDialogProps extends React.ComponentProps<typeof Dialog> {
  user: UserSummary;
}

export function DeleteUserDialog({
  user,
  onOpenChange,
  ...props
}: Readonly<DeleteUserDialogProps>) {
  const t = useTranslations('DeleteUserDialog');
  const [isPending, startTransition] = useTransition();

  const handleDelete = async () => {
    startTransition(async () => {
      try {
        const response = await fetch(`/api/users/${user.id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            throw new Error(t(errorCode));
          }
          throw new Error(t('error'));
        }
        const deletedUser: User = await response.json();
        toast.success(t('deleted_title'), {
          description: t('deleted_description', { name: deletedUser.name }),
        });
        onOpenChange?.(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : t('error'));
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('delete_confirm_title')}</DialogTitle>
          <DialogDescription>
            {t('delete_confirm_description')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={isPending}>
              {t('cancel')}
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('deleting')}
              </>
            ) : (
              t('confirm_delete')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
