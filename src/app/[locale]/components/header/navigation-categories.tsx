import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';
import { getCategoryKey } from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';

import { NavigationCategoryLink } from './navigation-category-link';

export async function NavigationCategories() {
  const locale = await getLocale();
  const t = await getTranslations('NavigationCategories');
  const categories = await categoryService.getAllCached(locale);

  return (
    <ul aria-label={t('label')} className="ms-4 border-s ps-2">
      {categories.map((category) => (
        <li key={category.id}>
          <Suspense fallback={<Skeleton className="mx-3 my-2.5 h-6 w-32" />}>
            <NavigationCategoryLink
              categoryKey={getCategoryKey(category)}
              categoryName={category.name}
              locale={locale}
            />
          </Suspense>
        </li>
      ))}
    </ul>
  );
}
