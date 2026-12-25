import { getTranslations } from 'next-intl/server';

import type { Category } from '@/features/categories/schema';
import { cn } from '@/lib/utils';

interface StoreHeaderProps {
  category?: Category | null;
}

export async function StoreHeader({ category }: Readonly<StoreHeaderProps>) {
  const t = await getTranslations('StoreHeader');

  const title = category
    ? t('categoryTitle', { name: category.name })
    : t('title');

  const subtitle = category?.description ?? t('subtitle');

  return (
    <div className="enter-rise space-y-8 py-12 text-center">
      <div className="space-y-6">
        <h1
          className={cn(
            'text-brand-gradient pb-2 leading-tight font-bold',
            'text-5xl md:text-6xl lg:text-7xl',
          )}
        >
          {title}
        </h1>

        {category && (
          <div className="enter-zoom animation-delay-200 bg-primary/10 text-primary inline-flex items-center rounded-full px-4 py-2 text-sm font-medium">
            {category.name}
          </div>
        )}

        <div className="relative">
          <div className="bg-brand-gradient absolute -top-2 left-1/2 h-6 w-6 -translate-x-1/2 rounded-full opacity-50 blur-lg" />
          <div className="bg-brand-gradient mx-auto h-1 w-24 rounded-full" />
        </div>

        <p className="text-muted-foreground mx-auto max-w-2xl text-lg leading-relaxed">
          {subtitle}
        </p>
      </div>
    </div>
  );
}
