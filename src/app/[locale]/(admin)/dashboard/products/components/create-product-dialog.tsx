'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Form } from '@/components/ui/form';
import { Spinner } from '@/components/ui/spinner';
import {
  DEFAULT_MIN_STOCK,
  MAX_PRICE_CENTS,
  MAX_STOCK_UNITS,
  MIN_PRICE_CENTS,
} from '@/features/products/constants';
import type { Product } from '@/features/products/schema';
import {
  productFormSchema,
  type ProductForm,
  type ProductFormInput,
} from '@/features/products/validators';
import { useRouter } from '@/i18n/navigation';
import { formatMoney, toCents } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

import { ProductFormFields } from './product-form-fields';

interface CreateProductDialogProps extends React.ComponentProps<
  typeof Dialog
> {}

export function CreateProductDialog({
  onOpenChange,
  ...props
}: Readonly<CreateProductDialogProps>) {
  const t = useTranslations('CreateProductDialog');
  const locale = useLocale();
  const router = useRouter();
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [isPending, startTransition] = useTransition();

  const form = useForm<ProductFormInput, unknown, ProductForm>({
    resolver: zodResolver(productFormSchema, {
      error: (issue) =>
        t(`validation.${issue.path?.join('.')}`, {
          minPrice: formatMoney(MIN_PRICE_CENTS, locale),
          maxPrice: formatMoney(MAX_PRICE_CENTS, locale),
          maxStock: MAX_STOCK_UNITS,
        }),
    }),
    defaultValues: {
      name: '',
      description: '',
      categoryId: '',
      price: '',
      stock: '',
      minStock: DEFAULT_MIN_STOCK,
      image: '',
    },
  });

  const handleSubmit = async ({
    price,
    image,
    ...productData
  }: ProductForm) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(`/api/products?locale=${locale}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...productData,
            image: image || null,
            priceCents: toCents(price),
          }),
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t('error');
          form.setError('root', { message: errorMessage });
          return;
        }
        const product: Product = await response.json();
        toast.success(t('createdTitle'), {
          description: t('createdDescription', { name: product.name }),
        });
        onOpenChange?.(false);
        router.refresh();
        window.dispatchEvent(new Event('notifications:refresh'));
      } catch (error) {
        console.error('Error creating product:', error);
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[48rem]">
        <DialogHeader>
          <DialogTitle>{t('addProduct')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('formDescription')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
            <div className="space-y-6">
              <ProductFormFields
                isReadingImage={isReadingImage}
                onReadingImageChange={setIsReadingImage}
              />

              {form.formState.errors.root && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {form.formState.errors.root.message}
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter className="mt-6">
              <DialogClose asChild>
                <Button variant="outline" type="button">
                  {t('cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending || isReadingImage}>
                {isPending ? (
                  <>
                    <Spinner className="mr-2" />
                    {t('adding')}
                  </>
                ) : (
                  <>{t('add')}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
