'use client';

import { useId, useState } from 'react';
import { Search, SearchX } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { Category } from '@/features/categories/schema';
import type { LocalizedProduct } from '@/features/products/types';

import {
  arrangeProducts,
  isProductSort,
  PRODUCT_SORTS,
  type ProductSort,
} from './arrange-products';
import { CustomBlendCard } from './product/custom-blend-card';

const PRELOADED_IMAGE_COUNT = 2;

interface StoreContentProps {
  products: LocalizedProduct[];
  category?: Category;
}

export function StoreContent({
  products,
  category,
}: Readonly<StoreContentProps>) {
  const t = useTranslations('StoreContent');
  const locale = useLocale();
  const searchId = useId();
  const sortId = useId();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<ProductSort>('recommended');

  const visibleProducts = arrangeProducts(products, { search, sort, locale });
  const showCustomBlend =
    search === '' && (!category || category.slug === FLOWER_ESSENCE_SLUG);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div className="relative w-full sm:w-80">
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
            className="pl-10"
          />
        </div>
        <div className="flex flex-1 items-center justify-between gap-4 sm:flex-none">
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {t('count', { count: visibleProducts.length })}
          </p>
          <div className="flex items-center gap-2">
            <label
              htmlFor={sortId}
              className="text-muted-foreground max-xs:sr-only text-sm"
            >
              {t('sort.label')}
            </label>
            <NativeSelect
              id={sortId}
              value={sort}
              onChange={({ target }) => {
                if (isProductSort(target.value)) setSort(target.value);
              }}
            >
              {PRODUCT_SORTS.map((option) => (
                <NativeSelectOption key={option} value={option}>
                  {t(`sort.${option}`)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        </div>
      </div>

      <h2 className="sr-only">{t('results')}</h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
        {showCustomBlend && (
          <div className="col-span-2">
            <CustomBlendCard />
          </div>
        )}
        {visibleProducts.length === 0 && (
          <Empty
            className={
              showCustomBlend
                ? 'col-span-2 md:col-span-full lg:col-span-2'
                : 'col-span-full min-h-[40vh]'
            }
          >
            <EmptyHeader>
              <EmptyMedia>
                <SearchX />
              </EmptyMedia>
              <EmptyTitle>
                <h2>{t('noProducts')}</h2>
              </EmptyTitle>
              <EmptyDescription>
                {search === '' ? t('checkLater') : t('tryAnotherSearch')}
              </EmptyDescription>
            </EmptyHeader>
            {search !== '' && (
              <EmptyContent>
                <Button variant="outline" onClick={() => setSearch('')}>
                  {t('clearSearch')}
                </Button>
              </EmptyContent>
            )}
          </Empty>
        )}
        {visibleProducts.map((product, index) => (
          <ProductCard
            key={product.id}
            product={product}
            isPreloaded={index < PRELOADED_IMAGE_COUNT}
          />
        ))}
      </div>
    </div>
  );
}
