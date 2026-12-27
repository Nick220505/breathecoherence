import { Suspense } from 'react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/i18n/navigation';

import { AdminDashboardLink } from './admin-dashboard-link';
import { NavigationLink } from './navigation-link';
import { getNavigationLinkClassName } from './navigation-styles';

interface NavigationItemsProps {
  categories?: React.ReactNode;
}

export async function NavigationItems({
  categories,
}: Readonly<NavigationItemsProps>) {
  const t = await getTranslations('NavigationItems');

  return (
    <nav
      aria-label={t('label')}
      className="flex flex-col gap-1 lg:flex-row lg:items-center"
    >
      <Suspense
        fallback={
          <Link href="/store" className={getNavigationLinkClassName()}>
            {t('store')}
          </Link>
        }
      >
        <NavigationLink href="/store">{t('store')}</NavigationLink>
      </Suspense>
      {categories}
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
