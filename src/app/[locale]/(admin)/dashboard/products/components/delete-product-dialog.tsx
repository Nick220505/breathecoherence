'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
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
import type { ProductWithCategory } from '@/features/products/types';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface DeleteProductDialogProps extends React.ComponentProps<typeof Dialog> {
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
  const [isPending, startTransition] = useTransition();

  const handleDelete = async () => {
    startTransition(async () => {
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
        onOpenChange?.(false);
        router.refresh();
        window.dispatchEvent(new Event('notifications:refresh'));
      } catch (error) {
        console.error('Error deleting product:', error);
        toast.error(t('error'));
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
