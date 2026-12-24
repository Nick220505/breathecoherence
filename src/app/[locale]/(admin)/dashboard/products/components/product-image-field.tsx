'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { Image as ImageIcon, Loader2, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  MAX_IMAGE_FILE_MEGABYTES,
  PRODUCT_IMAGE_TYPES,
} from '@/features/products/constants';
import { readProductImage } from '@/features/products/read-product-image';
import type {
  ProductForm,
  ProductFormInput,
} from '@/features/products/validators';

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
    form.setError('imageBase64', { message });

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
      form.setValue('imageBase64', await readProductImage(file));
      form.clearErrors('imageBase64');
    } catch (error) {
      console.error('Error reading the product image:', error);
      showImageError(t('unreadable'));
    } finally {
      onReadingImageChange(false);
    }
  };

  const handleRemove = () => {
    form.setValue('imageBase64', '');
    form.clearErrors('imageBase64');
  };

  return (
    <FormField
      control={form.control}
      name="imageBase64"
      render={({ field }) => (
        <FormItem>
          <FormLabel className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            {t('image')}
          </FormLabel>
          <FormControl>
            <div className="flex items-center gap-4">
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg border-2 border-dashed">
                {isReadingImage && (
                  <div className="bg-background/50 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-xs">
                    <Loader2 className="text-primary h-6 w-6 animate-spin" />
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
                  aria-label={t('image')}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="sm:flex-1"
                  disabled={isReadingImage}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isReadingImage ? t('readingImage') : t('chooseFile')}
                </Button>
                {field.value && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isReadingImage}
                    onClick={handleRemove}
                  >
                    <Trash2 className="h-4 w-4" />
                    {t('removeImage')}
                  </Button>
                )}
              </div>
            </div>
          </FormControl>
          <FormDescription>
            {t('help', { maxMegabytes: MAX_IMAGE_FILE_MEGABYTES })}
          </FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
