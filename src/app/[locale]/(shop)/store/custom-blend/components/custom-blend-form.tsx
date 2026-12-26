'use client';

import { useId, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';

import { BaseChoice } from '@/components/base-choice';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showCartToast } from '@/features/products/cart-toast';
import {
  CUSTOM_BLEND_CART_ID_PREFIX,
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
} from '@/features/products/constants';
import { matchesSearch } from '@/features/products/search';
import type { ProductWithCategory } from '@/features/products/types';
import { useCart } from '@/features/products/use-cart';
import {
  customBlendFormSchema,
  type CustomBlendFormValues,
} from '@/features/products/validators';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

import { BlendFigure } from './blend-figure';
import { EssenceOption } from './essence-option';

const MAX_ESSENCES = 7;
const MIN_ESSENCES = 2;
const EMPTY_BLEND: CustomBlendFormValues = {
  base: '',
  essenceIds: Array.from({ length: MAX_ESSENCES }, () => ''),
};

interface CustomBlendFormProps {
  flowerEssences: ProductWithCategory[];
}

export function CustomBlendForm({
  flowerEssences,
}: Readonly<CustomBlendFormProps>) {
  const t = useTranslations('CustomBlendForm');
  const locale = useLocale();
  const essencesId = useId();
  const searchId = useId();
  const { addToCart, canAddToCart } = useCart();
  const [search, setSearch] = useState('');

  const form = useForm<CustomBlendFormValues>({
    resolver: zodResolver(customBlendFormSchema),
    defaultValues: EMPTY_BLEND,
  });

  const [base, blendEssenceIds] = useWatch({
    control: form.control,
    name: ['base', 'essenceIds'],
  });
  const essenceIds = blendEssenceIds.filter((essenceId) => essenceId !== '');
  const isSelectionComplete = customBlendFormSchema.safeParse({
    base,
    essenceIds: blendEssenceIds,
  }).success;

  const selectedEssences = essenceIds.flatMap((essenceId) =>
    flowerEssences.filter((essence) => essence.id === essenceId),
  );
  const visibleEssences = flowerEssences.filter((essence) =>
    matchesSearch(essence, search),
  );
  const hasRemainingUnits = selectedEssences.every(
    (essence) => essence.stock === 0 || canAddToCart(essence),
  );
  const hasEnoughEssences =
    flowerEssences.filter((essence) => essence.stock > 0).length >=
    MIN_ESSENCES;

  const toggleEssence = (essenceId: string) => {
    const nextEssenceIds = essenceIds.includes(essenceId)
      ? essenceIds.filter((selectedId) => selectedId !== essenceId)
      : [...essenceIds, essenceId];

    form.setValue(
      'essenceIds',
      EMPTY_BLEND.essenceIds.map((_, index) => nextEssenceIds[index] ?? ''),
    );
  };

  const handleAddToCart = (values: CustomBlendFormValues) => {
    if (values.base === '') return;

    const essences = selectedEssences.map(({ id, name, stock }) => ({
      id,
      name,
      stock,
    }));
    const essenceNames = essences.map(({ name }) => name).join(', ');
    const name = t('cart.name', { essences: essenceNames });

    addToCart({
      id: `${CUSTOM_BLEND_CART_ID_PREFIX}${crypto.randomUUID()}`,
      name,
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
      customBlend: { base: values.base, essenceIds, essences },
    });
    showCartToast({
      message: t('added', { name }),
      viewCartLabel: t('viewCart'),
    });
    form.reset(EMPTY_BLEND);
    setSearch('');
  };

  return (
    <form
      onSubmit={form.handleSubmit(handleAddToCart)}
      className="grid gap-8 lg:grid-cols-[5fr_7fr] lg:gap-14"
    >
      <div className="contents lg:sticky lg:top-24 lg:block lg:space-y-4 lg:self-start">
        <div className="bg-brand-accent-900 text-brand-accent-50 flex flex-col items-center gap-4 rounded-3xl p-6">
          <BlendFigure
            base={base === '' ? null : base}
            essenceIds={essenceIds}
            className="w-full max-w-56 lg:max-w-80"
          />
          <p className="min-h-10 text-center text-sm text-balance">
            {selectedEssences.length === 0
              ? t('figureHint')
              : selectedEssences.map(({ name }) => name).join(' · ')}
          </p>
        </div>

        <div className="bg-background/95 lg:bg-card sticky bottom-0 z-10 order-last -mx-4 space-y-3 border-t px-4 py-4 backdrop-blur-md max-lg:pr-24 sm:-mx-6 sm:pl-6 lg:static lg:mx-0 lg:rounded-2xl lg:border lg:p-5">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm">
              {t('selected', { count: essenceIds.length, max: MAX_ESSENCES })}
            </span>
            <span className="font-heading text-2xl font-medium tabular-nums">
              {formatMoney(CUSTOM_BLEND_PRICE_CENTS, locale)}
            </span>
          </div>
          {!hasRemainingUnits && (
            <p role="status" className="text-destructive text-sm">
              {t('allUnitsInCart')}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!isSelectionComplete || !hasRemainingUnits}
          >
            {t('addToCart')}
          </Button>
        </div>
      </div>

      <div className="space-y-10">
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

        <BaseChoice
          value={base === '' ? null : base}
          onChange={(selectedBase) => form.setValue('base', selectedBase)}
        />

        <section aria-labelledby={essencesId} className="space-y-4">
          <div className="space-y-1">
            <h2 id={essencesId} className="font-sans text-base font-medium">
              {t('essences.title')}
            </h2>
            <p className="text-muted-foreground text-sm">
              {t('essences.description')}
            </p>
          </div>
          <div className="relative">
            <label htmlFor={searchId} className="sr-only">
              {t('search')}
            </label>
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
            <Input
              id={searchId}
              type="search"
              value={search}
              placeholder={t('search')}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
              className="pl-10"
            />
          </div>
          {visibleEssences.length === 0 && (
            <p className="text-muted-foreground py-6 text-center text-sm">
              {t('noResults')}
            </p>
          )}
          <ul className="grid gap-3 xl:grid-cols-2">
            {visibleEssences.map((essence) => {
              const isSelected = essenceIds.includes(essence.id);

              return (
                <li key={essence.id}>
                  <EssenceOption
                    essence={essence}
                    isSelected={isSelected}
                    isDisabled={
                      !isSelected &&
                      (essence.stock === 0 ||
                        essenceIds.length === MAX_ESSENCES)
                    }
                    onToggle={() => toggleEssence(essence.id)}
                  />
                </li>
              );
            })}
          </ul>
          <p className="text-muted-foreground text-sm">{t('whatsappHelp')}</p>
        </section>
      </div>
    </form>
  );
}
