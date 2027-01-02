import { getLocale, getTranslations } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import {
  getCategoryHref,
  getCategoryKey,
} from '@/features/categories/category-link';
import type { LocalizedCategory } from '@/features/categories/types';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface StoreHeaderProps {
  categories: LocalizedCategory[];
  category?: LocalizedCategory;
}

export async function StoreHeader({
  categories,
  category,
}: Readonly<StoreHeaderProps>) {
  const locale = await getLocale();
  const t = await getTranslations('StoreHeader');

  const tabs = [
    { id: 'all', name: t('all'), href: '/store', isActive: !category },
    ...categories.map((option) => ({
      id: option.id,
      name: option.name,
      href: getCategoryHref(locale, getCategoryKey(option)),
      isActive: option.id === category?.id,
    })),
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          category ? t('categoryTitle', { name: category.name }) : t('title')
        }
        description={category?.description ?? t('subtitle')}
      />
      <nav
        aria-label={t('categories')}
        className="-mx-4 flex scrollbar-none gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
      >
        {tabs.map(({ id, name, href, isActive }) => (
          <Link
            key={id}
            href={href}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'focus-visible:ring-ring/50 rounded-full border px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px]',
              isActive
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input bg-card hover:bg-accent',
            )}
          >
            {name}
          </Link>
        ))}
      </nav>
    </div>
  );
}
