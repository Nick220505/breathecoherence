import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';
import type { ErrorResponse } from './lib/types';

const { pathnames, locales } = routing;

const READING_METHODS = ['GET', 'HEAD', 'OPTIONS'];

const handleI18nRouting = createMiddleware(routing);

const findPrivateLocale = (pathname: string) =>
  locales.find((locale) =>
    [pathnames['/account'][locale], pathnames['/dashboard']].some((route) =>
      `${pathname}/`.startsWith(`/${locale}${route}/`),
    ),
  );

/** The matcher sends here only the API requests that a page of another site made. */
const answerOtherSite = ({ method }: NextRequest): NextResponse =>
  READING_METHODS.includes(method)
    ? NextResponse.next()
    : NextResponse.json<ErrorResponse>(
        { error: 'Requests from other sites are not allowed' },
        { status: 403 },
      );

export default function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith('/api/'))
    return answerOtherSite(request);

  const privateLocale = findPrivateLocale(request.nextUrl.pathname);

  if (privateLocale && !getSessionCookie(request)) {
    const loginPathname = `/${privateLocale}${pathnames['/login'][privateLocale]}`;
    return NextResponse.redirect(new URL(loginPathname, request.url));
  }

  return handleI18nRouting(request);
}

export const config = {
  matcher: [
    '/((?!api|_next|_vercel|.*\\..*).*)',
    {
      source: '/api/:path*',
      has: [
        {
          type: 'header',
          key: 'sec-fetch-site',
          value: '(cross-site|same-site)',
        },
      ],
    },
  ],
};
