'use client';

import { useTransition } from 'react';
import type { Category } from '@/features/categories/validators';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { ErrorResponse } from '@/lib/types';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';

interface DeleteCategoryDialogProps extends React.ComponentProps<
  typeof Dialog
> {
  category: Category;
}

export function DeleteCategoryDialog({
  category,
  onOpenChange,
  ...props
}: Readonly<DeleteCategoryDialogProps>) {
  const t = useTranslations('DeleteCategoryDialog');
  const [isPending, startTransition] = useTransition();

  const handleDelete = async () => {
    startTransition(async () => {
      try {
        const response = await fetch(`/api/categories/${category.id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            throw new Error(t(errorCode));
          }
          throw new Error(t('error'));
        }
        const deletedCategory: Category = await response.json();
        toast.success(t('deletedTitle'), {
          description: t('deletedDescription', { name: deletedCategory.name }),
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
          <DialogTitle>{t('deleteConfirmTitle')}</DialogTitle>
          <DialogDescription>{t('deleteConfirmDescription')}</DialogDescription>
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
              t('confirmDelete')
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
