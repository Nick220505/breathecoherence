import { Suspense } from 'react';
import { AlertCircle } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { Skeleton } from '@/components/ui/skeleton';
import { getCategoryKey } from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';
import { Link } from '@/i18n/navigation';

import { AdminDashboardLink } from './admin-dashboard-link';
import { NavigationCategoryButton } from './navigation-category-button';
import { NavigationLink } from './navigation-link';
import { getNavigationLinkClassName } from './navigation-styles';

export async function NavigationItems() {
  const locale = await getLocale();
  const t = await getTranslations('NavigationItems');

  const categories = await categoryService.getAllCached(locale);

  return (
    <nav
      aria-label={t('label')}
      className="flex flex-col gap-1 lg:flex-row lg:items-center"
    >
      {categories ? (
        categories.map((category) => (
          <Suspense
            key={category.id}
            fallback={<Skeleton className="h-9 w-28" />}
          >
            <NavigationCategoryButton
              categoryKey={getCategoryKey(category)}
              categoryName={category.name}
              locale={locale}
            />
          </Suspense>
        ))
      ) : (
        <p className="text-warning-foreground flex items-center gap-2 px-3 py-2 text-sm">
          <AlertCircle className="size-4" />
          {t('error.loadCategories')}
        </p>
      )}
      <Suspense
        fallback={
          <Link
            href="/therapeutic-appointments"
            className={getNavigationLinkClassName()}
          >
            {t('appointments')}
          </Link>
        }
      >
        <NavigationLink href="/therapeutic-appointments">
          {t('appointments')}
        </NavigationLink>
        <AdminDashboardLink />
      </Suspense>
    </nav>
  );
}
