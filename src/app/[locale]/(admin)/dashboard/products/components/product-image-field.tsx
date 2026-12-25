'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { Image as ImageIcon, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import {
  MAX_IMAGE_FILE_MEGABYTES,
  PRODUCT_IMAGE_TYPES,
} from '@/features/products/constants';
import type {
  ProductForm,
  ProductFormInput,
} from '@/features/products/validators';

import { readProductImage } from './read-product-image';

const BYTES_PER_MEGABYTE = 1024 * 1024;

interface ProductImageFieldProps {
  isReadingImage: boolean;
  onReadingImageChange: (isReadingImage: boolean) => void;
}

export function ProductImageField({
  isReadingImage,
  onReadingImageChange,
}: Readonly<ProductImageFieldProps>) {
  const t = useTranslations('ProductImageField');
  const form = useFormContext<ProductFormInput, unknown, ProductForm>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showImageError = (message: string) =>
    form.setError('image', { message });

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!PRODUCT_IMAGE_TYPES.includes(file.type)) {
      showImageError(t('invalidType'));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_MEGABYTES * BYTES_PER_MEGABYTE) {
      showImageError(t('tooLarge', { maxMegabytes: MAX_IMAGE_FILE_MEGABYTES }));
      return;
    }

    onReadingImageChange(true);
    try {
      form.setValue('image', await readProductImage(file));
      form.clearErrors('image');
    } catch (error) {
      console.error('Error reading the product image:', error);
      showImageError(t('unreadable'));
    } finally {
      onReadingImageChange(false);
    }
  };

  const handleRemove = () => {
    form.setValue('image', '');
    form.clearErrors('image');
  };

  return (
    <Controller
      control={form.control}
      name="image"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldLabel htmlFor="product-image">
            <ImageIcon className="size-4" />
            {t('image')}
          </FieldLabel>
          <div className="flex items-center gap-4">
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border-2 border-dashed">
              {isReadingImage && (
                <div className="bg-background/50 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-xs">
                  <Spinner className="text-brand size-6" />
                </div>
              )}
              {field.value ? (
                <Image
                  src={field.value}
                  alt={t('preview')}
                  fill
                  className="object-cover"
                  sizes="96px"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <ImageIcon className="text-muted-foreground/50 h-8 w-8" />
                </div>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-2 sm:flex-row">
              <input
                ref={fileInputRef}
                type="file"
                accept={PRODUCT_IMAGE_TYPES.join(',')}
                onChange={handleFileChange}
                disabled={isReadingImage}
                id="product-image"
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                className="text-foreground sm:flex-1"
                aria-describedby={
                  fieldState.invalid
                    ? 'product-image-hint product-image-error'
                    : 'product-image-hint'
                }
                disabled={isReadingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                {isReadingImage ? t('readingImage') : t('chooseFile')}
              </Button>
              {field.value && (
                <Button
                  type="button"
                  variant="outline"
                  className="text-foreground"
                  disabled={isReadingImage}
                  onClick={handleRemove}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('removeImage')}
                </Button>
              )}
            </div>
          </div>
          <FieldDescription id="product-image-hint">
            {t('help', { maxMegabytes: MAX_IMAGE_FILE_MEGABYTES })}
          </FieldDescription>
          <FieldError id="product-image-error" errors={[fieldState.error]} />
        </Field>
      )}
    />
  );
}
