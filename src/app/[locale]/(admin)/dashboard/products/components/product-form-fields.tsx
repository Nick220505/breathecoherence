'use client';

import { useEffect, useState } from 'react';
import {
  BellRing,
  Box,
  DollarSign,
  Info,
  Package2,
  Tags,
  TriangleAlert,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useFormContext } from 'react-hook-form';
import { toast } from 'sonner';

import { TextField } from '@/components/text-field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/features/categories/schema';
import type {
  ProductForm,
  ProductFormInput,
} from '@/features/products/validators';
import { Link } from '@/i18n/navigation';

import { ProductImageField } from './product-image-field';

interface ProductFormFieldsProps {
  isReadingImage: boolean;
  onReadingImageChange: (isReadingImage: boolean) => void;
}

export function ProductFormFields({
  isReadingImage,
  onReadingImageChange,
}: Readonly<ProductFormFieldsProps>) {
  const t = useTranslations('ProductFormFields');
  const locale = useLocale();
  const form = useFormContext<ProductFormInput, unknown, ProductForm>();
  const [categories, setCategories] = useState<Category[] | null>(null);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await fetch(`/api/categories?locale=${locale}`);
        if (!response.ok) {
          toast.error(t('categoriesError'));
          return;
        }
        const loadedCategories: Category[] = await response.json();
        setCategories(loadedCategories);
      } catch (error) {
        console.error('Error loading categories:', error);
        toast.error(t('categoriesError'));
      }
    };

    void loadCategories();
  }, [t, locale]);

  return (
    <>
      <TextField
        control={form.control}
        name="name"
        label={t('name')}
        icon={Tags}
        placeholder={t('placeholder.name')}
      />

      <Controller
        control={form.control}
        name="description"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="product-description">
              <Info className="size-4" />
              {t('description')}
            </FieldLabel>
            <Textarea
              {...field}
              id="product-description"
              placeholder={t('placeholder.description')}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid ? 'product-description-error' : undefined
              }
            />
            <FieldError
              id="product-description-error"
              errors={[fieldState.error]}
            />
          </Field>
        )}
      />

      {categories?.length === 0 && (
        <Alert>
          <TriangleAlert className="h-4 w-4" />
          <AlertDescription>
            <p>{t('noCategories')}</p>
            <Link
              href="/dashboard/categories"
              className="text-brand font-medium underline"
            >
              {t('goToCategories')}
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="product-category">
                <Box className="size-4" />
                {t('category')}
              </FieldLabel>
              <Select
                items={categories?.map(({ id, name }) => ({
                  value: id,
                  label: name,
                }))}
                name={field.name}
                value={
                  categories?.some(({ id }) => id === field.value)
                    ? field.value
                    : null
                }
                onValueChange={field.onChange}
              >
                <SelectTrigger
                  id="product-category"
                  ref={field.ref}
                  onBlur={field.onBlur}
                  className="w-full"
                  aria-invalid={fieldState.invalid}
                  aria-describedby={
                    fieldState.invalid ? 'product-category-error' : undefined
                  }
                >
                  <SelectValue placeholder={t('placeholder.category')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectLabel>{t('categoriesLabel')}</SelectLabel>
                    {categories?.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldError
                id="product-category-error"
                errors={[fieldState.error]}
              />
            </Field>
          )}
        />

        <TextField
          control={form.control}
          name="price"
          label={t('price')}
          icon={DollarSign}
          type="number"
          step="0.01"
          min="0.01"
          placeholder={t('placeholder.price')}
        />

        <TextField
          control={form.control}
          name="stock"
          label={t('stock')}
          icon={Package2}
          type="number"
          min="0"
          placeholder={t('placeholder.stock')}
        />

        <TextField
          control={form.control}
          name="minStock"
          label={t('minStock')}
          icon={BellRing}
          type="number"
          min="0"
          description={t('minStockHelp')}
        />
      </div>

      <ProductImageField
        isReadingImage={isReadingImage}
        onReadingImageChange={onReadingImageChange}
      />
    </>
  );
}
