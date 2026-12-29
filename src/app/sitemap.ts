import type { MetadataRoute } from 'next';

import {
  getCategoryHref,
  getCategoryKey,
} from '@/features/categories/category-link';
import { categoryService } from '@/features/categories/service';
import { productService } from '@/features/products/service';
import { routing } from '@/i18n/routing';
import { getPageLanguages, getPageUrl } from '@/lib/site-metadata';

type GetHref = Parameters<typeof getPageUrl>[1];

const staticPages: GetHref[] = [
  () => '/',
  () => '/store',
  () => '/store/custom-blend',
  () => '/store/flower-essences',
  () => '/therapeutic-appointments',
  () => '/privacy',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products] = await Promise.all([
    categoryService.getAllCached(routing.defaultLocale),
    productService.getActiveCached(routing.defaultLocale),
  ]);

  const categoryPages = categories.map(
    (category): GetHref =>
      (locale) =>
        getCategoryHref(locale, getCategoryKey(category)),
  );
  const productPages = products.map(({ id }): GetHref => () => ({
    pathname: '/store/product/[id]',
    params: { id },
  }));

  return [...staticPages, ...categoryPages, ...productPages].flatMap(
    (getHref) =>
      routing.locales.map((locale) => ({
        url: getPageUrl(locale, getHref),
        alternates: { languages: getPageLanguages(getHref) },
      })),
  );
}
