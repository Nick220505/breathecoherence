'use client';

import { useSearchParams } from 'next/navigation';
import type { Locale } from 'next-intl';

import {
  getCategoryHref,
  getCategoryParam,
} from '@/features/categories/category-link';
import { Link } from '@/i18n/navigation';

import { getNavigationLinkClassName } from './navigation-styles';

interface NavigationCategoryButtonProps {
  categoryKey: string;
  categoryName: string;
  locale: Locale;
}

export function NavigationCategoryButton({
  categoryKey,
  categoryName,
  locale,
}: Readonly<NavigationCategoryButtonProps>) {
  const searchParams = useSearchParams();
  const isActive = searchParams.get(getCategoryParam(locale)) === categoryKey;

  return (
    <Link
      href={getCategoryHref(locale, categoryKey)}
      aria-current={isActive ? 'page' : undefined}
      className={getNavigationLinkClassName(isActive)}
    >
      {categoryName}
    </Link>
  );
}
