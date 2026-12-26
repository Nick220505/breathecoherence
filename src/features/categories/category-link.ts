import type { Locale } from 'next-intl';

import type { LocalizedCategory } from './types';

const CATEGORY_PARAMS: Record<Locale, 'category' | 'categoria'> = {
  en: 'category',
  es: 'categoria',
};

export interface CategorySearchParams {
  category?: string | string[];
  categoria?: string | string[];
}

export function getCategoryParam(locale: Locale) {
  return CATEGORY_PARAMS[locale];
}

export function getCategoryHref(locale: Locale, categoryKey: string) {
  return {
    pathname: '/store',
    query: { [getCategoryParam(locale)]: categoryKey },
  } as const;
}

export function getCategoryKey({
  slug,
  defaultName,
}: Pick<LocalizedCategory, 'slug' | 'defaultName'>): string {
  return slug ?? defaultName;
}

export function findRequestedCategory(
  categories: LocalizedCategory[],
  { category, categoria }: CategorySearchParams,
): LocalizedCategory | undefined {
  const [requestedCategory = ''] = [category ?? categoria].flat();

  return categories.find(({ name, defaultName, slug }) =>
    [name, defaultName, slug].some(
      (categoryKey) =>
        categoryKey?.toLowerCase() === requestedCategory.toLowerCase(),
    ),
  );
}
