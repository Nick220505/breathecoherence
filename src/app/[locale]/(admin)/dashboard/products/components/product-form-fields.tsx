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
import { useFormContext } from 'react-hook-form';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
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
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <Tags className="h-4 w-4" />
              {t('name')}
            </FormLabel>
            <FormControl>
              <Input placeholder={t('placeholder.name')} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center gap-2">
              <Info className="h-4 w-4" />
              {t('description')}
            </FormLabel>
            <FormControl>
              <Textarea placeholder={t('placeholder.description')} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {categories?.length === 0 && (
        <Alert>
          <TriangleAlert className="h-4 w-4" />
          <AlertDescription>
            <p>{t('noCategories')}</p>
            <Link
              href="/dashboard/categories"
              className="text-primary font-medium underline"
            >
              {t('goToCategories')}
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Box className="h-4 w-4" />
                {t('category')}
              </FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={t('placeholder.category')} />
                  </SelectTrigger>
                </FormControl>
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
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="price"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <DollarSign className="h-4 w-4" />
                {t('price')}
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder={t('placeholder.price')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="stock"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Package2 className="h-4 w-4" />
                {t('stock')}
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min="0"
                  placeholder={t('placeholder.stock')}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="minStock"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <BellRing className="h-4 w-4" />
                {t('minStock')}
              </FormLabel>
              <FormControl>
                <Input type="number" min="0" {...field} />
              </FormControl>
              <FormDescription>{t('minStockHelp')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <ProductImageField
        isReadingImage={isReadingImage}
        onReadingImageChange={onReadingImageChange}
      />
    </>
  );
}
