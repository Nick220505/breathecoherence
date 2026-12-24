'use client';

import { useSearchParams } from 'next/navigation';
import type { Locale } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  getCategoryHref,
  getCategoryParam,
} from '@/features/categories/category-link';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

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
  const active = searchParams.get(getCategoryParam(locale)) === categoryKey;

  return (
    <Button
      variant="ghost"
      className={cn(
        'hover:bg-primary/10 flex w-full items-center justify-start gap-2 transition-colors duration-300 md:w-auto',
        active && 'bg-primary/10 font-semibold',
      )}
      asChild
    >
      <Link
        href={getCategoryHref(locale, categoryKey)}
        aria-current={active ? 'page' : undefined}
      >
        {categoryName}
      </Link>
    </Button>
  );
}
