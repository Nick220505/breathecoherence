'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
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

interface ProductStatusDialogProps extends ControlledDialogProps {
  product: ProductWithCategory;
}

export function ProductStatusDialog({
  product,
  onOpenChange,
  ...props
}: Readonly<ProductStatusDialogProps>) {
  const t = useTranslations('ProductStatusDialog');
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const action = product.isActive ? 'deactivate' : 'activate';

  const handleConfirm = () => {
    startTransition(async () => {
      try {
        const response = await fetch(
          `/api/products/${product.id}?locale=${locale}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isActive: !product.isActive }),
          },
        );
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          toast.error(
            errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
          );
          return;
        }
        toast.success(t(`${action}.doneTitle`), {
          description: t(`${action}.doneDescription`, { name: product.name }),
        });
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
        });
        window.dispatchEvent(new Event('notifications:refresh'));
      } catch (error) {
        console.error('Error updating the product status:', error);
        toast.error(t('error'));
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(`${action}.title`)}</DialogTitle>
          <DialogDescription>
            {t(`${action}.description`, { name: product.name })}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {t('cancel')}
          </DialogClose>
          <Button
            variant={product.isActive ? 'destructive' : 'default'}
            disabled={isPending}
            onClick={handleConfirm}
          >
            {isPending && <Spinner />}
            {t(`${action}.confirm`)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
