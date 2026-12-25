'use client';

import Image from 'next/image';
import { useId } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';

import { useCart } from '@/components/providers/cart-provider';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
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
import { cn } from '@/lib/utils';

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
  const baseOptions = [
    { value: 'brandy', label: t('base.brandy') },
    { value: 'water', label: t('base.water') },
  ];
  const essenceOptions = flowerEssences.map(({ id, name, stock }) => ({
    value: id,
    label: stock === 0 ? t('essence.outOfStock', { name }) : name,
    isOutOfStock: stock === 0,
  }));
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
          className="text-muted-foreground hover:text-foreground mb-8 inline-flex items-center gap-2 transition-colors"
        >
          <ArrowLeft className="size-4" />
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
              <div className="bg-primary/10 text-brand inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium">
                <Sparkles className="size-4" />
                {t('subtitle')}
              </div>
              <h1 className="text-brand-gradient text-4xl font-bold md:text-5xl">
                {t('title')}
              </h1>
              <p className="text-brand text-3xl font-bold">
                {formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale)}
              </p>
            </div>

            <div className="prose prose-gray dark:prose-invert max-w-none">
              <p className="text-muted-foreground text-lg leading-relaxed">
                {t('description')}
              </p>
              <p className="text-muted-foreground text-lg leading-relaxed">
                {t('whatsappHelp')}
              </p>
            </div>

            <div className="mb-12">
              <Link
                href="/store/flower-essences"
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'border-brand-500/20 hover:bg-brand-500/5 w-full',
                )}
              >
                {t('learnMore')}
              </Link>
            </div>

            <div className="border-brand-500/10 space-y-6 rounded-xl border bg-white/5 p-6 backdrop-blur-xs dark:bg-white/5">
              <Controller
                control={form.control}
                name="base"
                render={({ field }) => (
                  <Field>
                    <FieldLabel htmlFor={`${fieldId}-base`} className="gap-1">
                      {t('base.label')}
                      <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Select
                      items={baseOptions}
                      onValueChange={(value) => {
                        if (value === 'brandy' || value === 'water') {
                          field.onChange(value);
                        }
                      }}
                      value={field.value || null}
                    >
                      <SelectTrigger
                        ref={field.ref}
                        onBlur={field.onBlur}
                        id={`${fieldId}-base`}
                        className="w-full"
                      >
                        <SelectValue placeholder={t('base.placeholder')} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[200px]">
                        {baseOptions.map(({ value, label }) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: 7 }).map((_, index) => (
                  <Controller
                    key={index}
                    control={form.control}
                    name={`essenceIds.${index}`}
                    render={({ field }) => (
                      <Field>
                        <FieldLabel
                          htmlFor={`${fieldId}-essence-${index}`}
                          className="gap-1"
                        >
                          {t('essence.label', { number: index + 1 })}
                          {index < 2 && (
                            <span className="text-destructive">*</span>
                          )}
                        </FieldLabel>
                        <Select
                          items={essenceOptions}
                          onValueChange={(value) =>
                            field.onChange(
                              !value || value === NO_ESSENCE ? '' : value,
                            )
                          }
                          value={field.value || null}
                        >
                          <SelectTrigger
                            ref={field.ref}
                            onBlur={field.onBlur}
                            id={`${fieldId}-essence-${index}`}
                            className="w-full"
                          >
                            <SelectValue
                              placeholder={
                                index < 2 ? t('selectOption') : t('skipOption')
                              }
                            />
                          </SelectTrigger>
                          <SelectContent className="max-h-[200px]">
                            {index >= 2 && field.value !== '' && (
                              <SelectItem value={NO_ESSENCE}>
                                {t('skipOption')}
                              </SelectItem>
                            )}
                            {essenceOptions.map(
                              ({ value, label, isOutOfStock }) => (
                                <SelectItem
                                  key={value}
                                  value={value}
                                  disabled={
                                    isOutOfStock ||
                                    ((blendValues.essenceIds?.includes(value) ??
                                      false) &&
                                      field.value !== value)
                                  }
                                >
                                  {label}
                                </SelectItem>
                              ),
                            )}
                          </SelectContent>
                        </Select>
                      </Field>
                    )}
                  />
                ))}
              </div>
            </div>

            {!hasEnoughEssences && (
              <Alert>
                <AlertCircle />
                <AlertDescription className="text-foreground">
                  <p>{t('notEnoughEssences')}</p>
                  <Link href="/store" className="text-brand underline">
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
              variant="brand"
              className="w-full shadow-lg transition-all duration-300 hover:shadow-xl"
              size="lg"
              disabled={
                !isSelectionComplete || !hasRemainingUnits || isSubmitting
              }
            >
              {isSubmitting ? (
                <>
                  <Spinner />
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
