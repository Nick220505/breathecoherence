'use client';

import { startTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog';
import type { AlertDialog } from '@/components/ui/alert-dialog';
import type { ProductWithCategory } from '@/features/products/types';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface DeleteProductDialogProps extends React.ComponentProps<
  typeof AlertDialog
> {
  product: ProductWithCategory;
}

export function DeleteProductDialog({
  product,
  onOpenChange,
  ...props
}: Readonly<DeleteProductDialogProps>) {
  const t = useTranslations('DeleteProductDialog');
  const locale = useLocale();
  const router = useRouter();

  const handleDelete = async () => {
    try {
      const response = await fetch(
        `/api/products/${product.id}?locale=${locale}`,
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
        description: t('deletedDescription', { name: product.name }),
      });
      startTransition(() => {
        router.refresh();
        onOpenChange?.(false);
      });
      window.dispatchEvent(new Event('notifications:refresh'));
    } catch (error) {
      console.error('Error deleting product:', error);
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
