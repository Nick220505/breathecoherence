'use client';

import Image from 'next/image';
import { useId } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { useCart } from '@/components/providers/cart-provider';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CUSTOM_BLEND_CART_ID_PREFIX,
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
} from '@/features/products/constants';
import type { ProductWithCategory } from '@/features/products/types';
import {
  customBlendFormSchema,
  type CustomBlendFormValues,
} from '@/features/products/validators';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

const NO_ESSENCE = 'none';

interface CustomBlendFormProps {
  flowerEssences: ProductWithCategory[];
}

export function CustomBlendForm({
  flowerEssences,
}: Readonly<CustomBlendFormProps>) {
  const t = useTranslations('CustomBlendForm');
  const locale = useLocale();
  const { addToCart, canAddToCart } = useCart();
  const fieldId = useId();

  const form = useForm<CustomBlendFormValues>({
    resolver: zodResolver(customBlendFormSchema),
    mode: 'onChange',
    defaultValues: {
      base: '',
      essenceIds: Array(7).fill(''),
    },
  });

  const blendValues = useWatch({ control: form.control });
  const isSelectionComplete =
    customBlendFormSchema.safeParse(blendValues).success;
  const { isSubmitting } = form.formState;

  const selectedEssences = flowerEssences
    .filter((essence) => blendValues.essenceIds?.includes(essence.id))
    .map(({ id, name, stock }) => ({ id, name, stock }));
  const hasRemainingUnits = selectedEssences.every((essence) => {
    const product = flowerEssences.find(({ id }) => id === essence.id);
    return !product || product.stock === 0 || canAddToCart(product);
  });
  const hasEnoughEssences =
    flowerEssences.filter((essence) => essence.stock > 0).length >= 2;

  const handleAddToCart = async (values: CustomBlendFormValues) => {
    if (values.base === '') return;

    const essenceIds = values.essenceIds.filter(
      (essenceId) => essenceId !== '',
    );
    const essences = essenceIds.flatMap((essenceId) =>
      selectedEssences.filter((essence) => essence.id === essenceId),
    );
    const essenceNames = essences.map((essence) => essence.name).join(', ');

    addToCart({
      id: `${CUSTOM_BLEND_CART_ID_PREFIX}${crypto.randomUUID()}`,
      name: t('cart.name', { essences: essenceNames }),
      description: t('cart.description', {
        base: t(`base.${values.base}`),
        essences: essenceNames,
      }),
      categoryId: 'custom-blend-category',
      priceCents: CUSTOM_BLEND_PRICE_CENTS,
      stock: 999,
      imageUrl: CUSTOM_BLEND_IMAGE_PATH,
      createdAt: new Date(),
      updatedAt: new Date(),
      customBlend: {
        base: values.base,
        essenceIds,
        essences,
      },
    });
  };

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <Link
          href="/store"
          className="mb-8 inline-flex items-center text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          {t('backToStore')}
        </Link>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
          <div className="lg:sticky lg:top-8">
            <div className="group relative aspect-square overflow-hidden rounded-2xl">
              <Image
                src="/images/custom-blend.jpg"
                alt={t('imageAlt')}
                fill
                className="transform object-cover transition-transform duration-500 group-hover:scale-105"
                preload
                sizes="(max-width: 768px) 100vw, 50vw"
              />
              <div className="absolute inset-0 bg-linear-to-t from-black/20 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            </div>
          </div>

          <div className="space-y-8">
            <div className="space-y-4">
              <div className="bg-primary/10 text-primary inline-flex items-center rounded-full px-3 py-1 text-sm font-medium">
                <Sparkles className="mr-2 h-4 w-4" />
                {t('subtitle')}
              </div>
              <h1 className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-4xl font-bold text-transparent md:text-5xl dark:from-purple-400 dark:to-blue-400">
                {t('title')}
              </h1>
              <p className="text-primary text-3xl font-bold">
                {formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale)}
              </p>
            </div>

            <div className="prose prose-gray dark:prose-invert max-w-none">
              <p className="text-lg leading-relaxed text-gray-600 dark:text-gray-300">
                {t('description')}
              </p>
              <p className="text-lg leading-relaxed text-gray-600 dark:text-gray-300">
                {t('whatsappHelp')}
              </p>
            </div>

            <div className="mb-12">
              <Link href="/store/flower-essences">
                <Button
                  variant="outline"
                  className="w-full border-purple-500/20 hover:bg-purple-500/5"
                >
                  {t('learnMore')}
                </Button>
              </Link>
            </div>

            <div className="space-y-6 rounded-xl border border-purple-500/10 bg-white/5 p-6 backdrop-blur-xs dark:bg-white/5">
              <div className="space-y-2">
                <label
                  htmlFor={`${fieldId}-base`}
                  className="text-sm font-medium text-gray-900 dark:text-gray-100"
                >
                  {t('base.label')}
                  <span className="ml-1 text-red-500">*</span>
                </label>
                <Controller
                  control={form.control}
                  name="base"
                  render={({ field }) => (
                    <Select
                      onValueChange={(value: string) => {
                        if (value === 'brandy' || value === 'water') {
                          field.onChange(value);
                        }
                      }}
                      value={field.value}
                    >
                      <SelectTrigger id={`${fieldId}-base`} className="w-full">
                        <SelectValue placeholder={t('base.placeholder')} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px] overflow-y-auto">
                        <SelectItem value="brandy">
                          {t('base.brandy')}
                        </SelectItem>
                        <SelectItem value="water">{t('base.water')}</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: 7 }).map((_, index) => (
                  <div key={index} className="space-y-2">
                    <label
                      htmlFor={`${fieldId}-essence-${index}`}
                      className="text-sm font-medium text-gray-900 dark:text-gray-100"
                    >
                      {t('essence.label', { number: index + 1 })}
                      {index < 2 && (
                        <span className="ml-1 text-red-500">*</span>
                      )}
                    </label>
                    <Controller
                      control={form.control}
                      name={`essenceIds.${index}`}
                      render={({ field }) => (
                        <Select
                          onValueChange={(value: string) =>
                            field.onChange(value === NO_ESSENCE ? '' : value)
                          }
                          value={field.value}
                        >
                          <SelectTrigger
                            id={`${fieldId}-essence-${index}`}
                            className="w-full"
                          >
                            <SelectValue
                              placeholder={
                                index < 2 ? t('selectOption') : t('skipOption')
                              }
                            />
                          </SelectTrigger>
                          <SelectContent className="max-h-[200px] overflow-y-auto">
                            {index >= 2 && field.value !== '' && (
                              <SelectItem value={NO_ESSENCE}>
                                {t('skipOption')}
                              </SelectItem>
                            )}
                            {flowerEssences.map((product) => (
                              <SelectItem
                                key={product.id}
                                value={product.id}
                                disabled={
                                  product.stock === 0 ||
                                  ((blendValues.essenceIds?.includes(
                                    product.id,
                                  ) ??
                                    false) &&
                                    field.value !== product.id)
                                }
                              >
                                {product.stock === 0
                                  ? t('essence.outOfStock', {
                                      name: product.name,
                                    })
                                  : product.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                ))}
              </div>
            </div>

            {!hasEnoughEssences && (
              <Alert>
                <AlertCircle />
                <AlertDescription className="text-foreground">
                  <p>{t('notEnoughEssences')}</p>
                  <Link href="/store" className="text-primary underline">
                    {t('backToStore')}
                  </Link>
                </AlertDescription>
              </Alert>
            )}
            {!hasRemainingUnits && (
              <p role="status" className="text-destructive text-sm">
                {t('allUnitsInCart')}
              </p>
            )}

            <Button
              onClick={() => void form.handleSubmit(handleAddToCart)()}
              className="w-full bg-linear-to-r from-purple-600 to-blue-600 text-white shadow-lg transition-all duration-300 hover:from-purple-700 hover:to-blue-700 hover:shadow-xl"
              size="lg"
              disabled={
                !isSelectionComplete || !hasRemainingUnits || isSubmitting
              }
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('addingToCart')}
                </>
              ) : (
                t('addToCart')
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
