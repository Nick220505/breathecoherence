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
import type { ProductWithCategory } from '@/features/product/validators';
import type { Product } from '@/features/product/schema';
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
  const [isPending, startTransition] = useTransition();

  const handleDelete = async () => {
    startTransition(async () => {
      try {
        const response = await fetch(`/api/products/${product.id}`, {
          method: 'DELETE',
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            throw new Error(t(errorCode));
          }
          throw new Error(t('error'));
        }
        const deletedProduct: Product = await response.json();
        toast.success(t('deleted_title'), {
          description: t('deleted_description', { name: deletedProduct.name }),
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
