import type { Locale } from 'next-intl';

import type { LocalizedCategory } from './types';

const CATEGORY_PARAMS: Record<Locale, 'category' | 'categoria'> = {
  en: 'category',
  es: 'categoria',
};

export interface CategorySearchParams {
  category?: string;
  categoria?: string;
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
  searchParams: CategorySearchParams | undefined,
): LocalizedCategory | undefined {
  const requestedCategory =
    searchParams?.category ?? searchParams?.categoria ?? '';

  return categories.find(({ name, defaultName, slug }) =>
    [name, defaultName, slug].some(
      (categoryKey) =>
        categoryKey?.toLowerCase() === requestedCategory.toLowerCase(),
    ),
  );
}
