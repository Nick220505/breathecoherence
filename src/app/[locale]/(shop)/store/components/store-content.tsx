'use client';

import { useTranslations } from 'next-intl';

import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import type { Category } from '@/features/categories/schema';
import type { LocalizedProduct } from '@/features/products/types';
import { cn } from '@/lib/utils';

import { CustomBlendCard } from './product/custom-blend-card';
import { ProductCard } from './product/product-card';
import { ProductSkeleton } from './product/product-skeleton';

interface StoreContentProps {
  products: LocalizedProduct[];
  category?: Category;
  isLoading: boolean;
}

export function StoreContent({
  products,
  category,
  isLoading,
}: Readonly<StoreContentProps>) {
  const t = useTranslations('StoreContent');
  const showCustomBlend = !category || category.slug === FLOWER_ESSENCE_SLUG;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {showCustomBlend && <ProductSkeleton />}
        {Array.from({ length: 5 }).map((_, i) => (
          <ProductSkeleton key={`skeleton-${i}`} />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
      {showCustomBlend && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <CustomBlendCard />
        </div>
      )}
      {products.length === 0 && (
        <div
          className={cn(
            'flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center',
            showCustomBlend ? 'lg:col-span-2' : 'col-span-full',
          )}
        >
          <div className="text-6xl">🔍</div>
          <h2 className="text-2xl font-semibold text-gray-600 dark:text-gray-400">
            {t('noProducts')}
          </h2>
          <p className="text-gray-500 dark:text-gray-500">
            {t('tryAdjusting')}
          </p>
        </div>
      )}
      {products.map((product, index) => (
        <div
          key={product.id}
          className={cn(
            'animate-in fade-in slide-in-from-bottom-4 duration-500',
            {
              1: 'delay-100',
              2: 'delay-200',
              3: 'delay-300',
              4: 'delay-400',
            }[index] ?? (index >= 5 ? 'delay-500' : ''),
          )}
        >
          <ProductCard product={product} index={index} />
        </div>
      ))}
    </div>
  );
}
