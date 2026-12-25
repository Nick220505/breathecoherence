import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import {
  findRequestedCategory,
  getCategoryHref,
  getCategoryKey,
  type CategorySearchParams,
} from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';
import { getPageAlternates } from '@/lib/site-metadata';

import { StoreCatalog } from './components/store-catalog';
import { StoreLoading } from './components/store-loading';

interface PageProps {
  searchParams?: Promise<CategorySearchParams>;
}

export async function generateMetadata({
  searchParams,
}: Readonly<PageProps>): Promise<Metadata> {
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

export default function StorePage({ searchParams }: Readonly<PageProps>) {
  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="space-y-12">
          <Suspense fallback={<StoreLoading />}>
            <StoreCatalog searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
