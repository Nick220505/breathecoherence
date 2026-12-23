import type { NextRequest } from 'next/server';
import { hasLocale, type Locale } from 'next-intl';

import { routing } from '@/i18n/routing';

export const LOCALE_HEADER = 'x-locale';

export function resolveLocale(requested: string | null | undefined): Locale {
  return hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
}

export function getRequestLocale(request: NextRequest): Locale {
  const locale = resolveLocale(request.nextUrl.searchParams.get('locale'));
  return locale;
}
