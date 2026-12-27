'use client';

import { useSearchParams } from 'next/navigation';
import type { Locale } from 'next-intl';

import {
  getCategoryHref,
  getCategoryParam,
} from '@/features/categories/category-link';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface NavigationCategoryLinkProps {
  categoryKey: string;
  categoryName: string;
  locale: Locale;
}

export function NavigationCategoryLink({
  categoryKey,
  categoryName,
  locale,
}: Readonly<NavigationCategoryLinkProps>) {
  const searchParams = useSearchParams();
  const isActive = searchParams.get(getCategoryParam(locale)) === categoryKey;

  return (
    <Link
      href={getCategoryHref(locale, categoryKey)}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'focus-visible:ring-ring/50 flex rounded-lg px-3 py-2.5 transition-colors outline-none focus-visible:ring-[3px]',
        isActive
          ? 'text-brand font-medium'
          : 'text-foreground/80 hover:text-foreground hover:bg-accent',
      )}
    >
      {categoryName}
    </Link>
  );
}
