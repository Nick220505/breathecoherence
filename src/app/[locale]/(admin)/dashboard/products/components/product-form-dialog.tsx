'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { FormError } from '@/components/form-error';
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
import type { Category } from '@/features/categories/schema';
import {
  DEFAULT_MIN_STOCK,
  MAX_PRICE_CENTS,
  MAX_STOCK_UNITS,
  MIN_PRICE_CENTS,
} from '@/features/products/constants';
import type { Product } from '@/features/products/schema';
import type { ProductWithCategory } from '@/features/products/types';
import {
  productFormSchema,
  type ProductForm,
  type ProductFormInput,
} from '@/features/products/validators';
import { useRouter } from '@/i18n/navigation';
import { formatMoney, fromCents, toCents } from '@/lib/money';
import type { ErrorResponse } from '@/lib/types';

import { ProductFormFields } from './product-form-fields';

interface ProductFormDialogProps extends ControlledDialogProps {
  product?: ProductWithCategory;
  categories: Category[];
}

export function ProductFormDialog({
  product,
  categories,
  onOpenChange,
  ...props
}: Readonly<ProductFormDialogProps>) {
  const t = useTranslations('ProductFormDialog');
  const locale = useLocale();
  const router = useRouter();
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [isPending, startTransition] = useTransition();

  const mode = product ? 'edit' : 'create';
  const savedImage = product?.imageUrl ?? '';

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
      name: product?.name ?? '',
      description: product?.description ?? '',
      categoryId: product?.categoryId ?? '',
      price: product ? fromCents(product.priceCents) : '',
      stock: product?.stock ?? '',
      minStock: product?.minStock ?? DEFAULT_MIN_STOCK,
      image: savedImage,
    },
  });

  const getRequestBody = ({ price, image, stock, ...values }: ProductForm) => {
    const productData = { ...values, priceCents: toCents(price) };

    if (!product) return { ...productData, stock, image: image || null };

    return {
      ...productData,
      image: image === savedImage ? undefined : image || null,
      stockChange:
        stock === product.stock
          ? undefined
          : { from: product.stock, to: stock },
    };
  };

  const handleSubmit = async (values: ProductForm) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(
          product
            ? `/api/products/${product.id}?locale=${locale}`
            : `/api/products?locale=${locale}`,
          {
            method: product ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(getRequestBody(values)),
          },
        );
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t(`${mode}.error`);
          form.setError(
            errorCode === 'ProductNameAlreadyExistsError' ? 'name' : 'root',
            { message: errorMessage },
            { shouldFocus: true },
          );
          if (product) router.refresh();
          return;
        }
        const savedProduct: Product = await response.json();
        toast.success(t(`${mode}.savedTitle`), {
          description: t(`${mode}.savedDescription`, {
            name: savedProduct.name,
          }),
        });
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
        });
        window.dispatchEvent(new Event('notifications:refresh'));
      } catch (error) {
        console.error('Error saving product:', error);
        form.setError('root', { message: t(`${mode}.error`) });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-[48rem]">
        <DialogHeader>
          <DialogTitle>{t(`${mode}.title`)}</DialogTitle>
          <DialogDescription className="sr-only">
            {t(`${mode}.description`)}
          </DialogDescription>
        </DialogHeader>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
            <div className="space-y-6">
              <ProductFormFields
                categories={categories}
                isReadingImage={isReadingImage}
                onReadingImageChange={setIsReadingImage}
              />

              <FormError message={form.formState.errors.root?.message} />
            </div>

            <DialogFooter className="mt-6">
              <DialogClose render={<Button variant="outline" type="button" />}>
                {t('cancel')}
              </DialogClose>
              <Button type="submit" disabled={isPending || isReadingImage}>
                {isPending ? (
                  <>
                    <Spinner />
                    {t(`${mode}.saving`)}
                  </>
                ) : (
                  t(`${mode}.save`)
                )}
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
      </DialogContent>
    </Dialog>
  );
}
