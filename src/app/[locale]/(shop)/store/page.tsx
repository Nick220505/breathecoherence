import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  findRequestedCategory,
  getCategoryHref,
  getCategoryKey,
} from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';
import { getPageAlternates } from '@/lib/site-metadata';

import { StoreCatalog } from './components/store-catalog';
import { StoreLoading } from './components/store-loading';

export async function generateMetadata({
  searchParams,
}: PageProps<'/[locale]/store'>): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('StorePage');

  const [categories, query] = await Promise.all([
    categoryService.getAllCached(locale),
    searchParams,
  ]);
  const category = findRequestedCategory(categories, query);
  if (!category) {
    return {
      title: t('title'),
      description: t('description'),
      alternates: getPageAlternates(locale, () => '/store'),
    };
  }

  return {
    title: category.name,
    description: category.description ?? t('description'),
    alternates: getPageAlternates(locale, (pageLocale) =>
      getCategoryHref(pageLocale, getCategoryKey(category)),
    ),
  };
}

export default function StorePage({
  searchParams,
}: PageProps<'/[locale]/store'>) {
  return (
    <div className="page-container space-y-8 pt-10 pb-16 sm:pt-12 sm:pb-24">
      <Suspense fallback={<StoreLoading />}>
        <StoreCatalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
