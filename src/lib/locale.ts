import type { NextRequest } from 'next/server';
import { hasLocale, type Locale } from 'next-intl';

import { routing } from '@/i18n/routing';

export function getRequestLocale(request: NextRequest): Locale {
  const requested = request.nextUrl.searchParams.get('locale') ?? undefined;
  return hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
}
