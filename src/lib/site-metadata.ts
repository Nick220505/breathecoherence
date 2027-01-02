import type { Metadata } from 'next';
import type { Locale } from 'next-intl';

import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

import { COMPANY_NAME, PRODUCTION_URL } from './site';

type Href = Parameters<typeof getPathname>[0]['href'];
type GetHref = (locale: Locale) => Href;

export const SITE_LOGO_PATH = '/images/BC-logo-transp-120.png';

export function getPageUrl(locale: Locale, getHref: GetHref): string {
  return `${PRODUCTION_URL}${getPathname({ locale, href: getHref(locale) })}`;
}

export function getPageLanguages(getHref: GetHref): Record<string, string> {
  const pageUrls = routing.locales.map((locale) => [
    locale,
    getPageUrl(locale, getHref),
  ]);

  return {
    ...Object.fromEntries(pageUrls),
    'x-default': getPageUrl(routing.defaultLocale, getHref),
  };
}

export function getPageAlternates(
  locale: Locale,
  getHref: GetHref,
): Metadata['alternates'] {
  return {
    canonical: getPageUrl(locale, getHref),
    languages: getPageLanguages(getHref),
  };
}

export function getOpenGraph(imageUrl?: string | null): Metadata['openGraph'] {
  return {
    type: 'website',
    siteName: COMPANY_NAME,
    ...(imageUrl && { images: [imageUrl] }),
  };
}
