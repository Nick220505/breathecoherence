import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';

const { pathnames, locales } = routing;

const handleI18nRouting = createMiddleware(routing);

const findPrivateLocale = (pathname: string) =>
  locales.find((locale) =>
    [pathnames['/account'][locale], pathnames['/dashboard']].some((route) =>
      `${pathname}/`.startsWith(`/${locale}${route}/`),
    ),
  );

export default function proxy(request: NextRequest): NextResponse {
  const privateLocale = findPrivateLocale(request.nextUrl.pathname);

  if (privateLocale && !getSessionCookie(request)) {
    const loginPathname = `/${privateLocale}${pathnames['/login'][privateLocale]}`;
    return NextResponse.redirect(new URL(loginPathname, request.url));
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
