'use client';

import { startTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import type { AlertDialog } from '@/components/ui/alert-dialog';
import type { Category } from '@/features/categories/schema';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface DeleteCategoryDialogProps extends React.ComponentProps<
  typeof AlertDialog
> {
  category: Category;
}

export function DeleteCategoryDialog({
  category,
  onOpenChange,
  ...props
}: Readonly<DeleteCategoryDialogProps>) {
  const t = useTranslations('DeleteCategoryDialog');
  const locale = useLocale();
  const router = useRouter();

  const handleDelete = async () => {
    try {
      const response = await fetch(
        `/api/categories/${category.id}?locale=${locale}`,
        {
          method: 'DELETE',
        },
      );
      if (!response.ok) {
        const { errorCode }: ErrorResponse = await response.json();
        const errorMessage =
          errorCode && t.has(errorCode) ? t(errorCode) : t('error');
        toast.error(errorMessage);
        return;
      }
      toast.success(t('deletedTitle'), {
        description: t('deletedDescription', { name: category.name }),
      });
      startTransition(() => {
        router.refresh();
        onOpenChange?.(false);
      });
    } catch (error) {
      console.error('Error deleting category:', error);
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
    />
  );
}
