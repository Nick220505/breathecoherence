import type { NextConfig } from 'next';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots';
import { withBotId } from 'botid/next/config';
import createNextIntlPlugin from 'next-intl/plugin';

import { buildScriptPolicy } from './src/lib/script-policy';

const withNextIntl = createNextIntlPlugin({
  experimental: {
    messages: {
      path: './src/messages',
      format: 'json',
      locales: 'infer',
      precompile: true,
    },
  },
});

const stagingPhotosUrl =
  'https://wbym38f3xx6p9res.public.blob.vercel-storage.com/products/**';
const productionPhotosUrl =
  'https://vv1nhql3imzy2uy8.public.blob.vercel-storage.com/products/**';

/** Only the browser tests set it, to know which lines they run. */
const isCoverageBuild = Boolean(process.env.E2E_COVERAGE);

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // PayPal opens a window that has to talk to the page.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: () => [
    { source: '/:path*', headers: securityHeaders },
    {
      // The API references load their viewer from another site. Production does
      // not serve them.
      source: '/((?!_next/image|api-docs|api/auth/reference).*)',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: buildScriptPolicy(
            [stagingPhotosUrl, productionPhotosUrl].map(
              (photosUrl) => new URL(photosUrl).origin,
            ),
          ),
        },
      ],
    },
  ],
  typescript: { ignoreBuildErrors: true },
  // The compiler adds branches of its own, which would count as not covered.
  reactCompiler: !isCoverageBuild,
  cacheComponents: true,
  partialPrefetching: false,
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Googlebot`),
  productionBrowserSourceMaps: isCoverageBuild,
  experimental: {
    globalNotFound: true,
    serverSourceMaps: isCoverageBuild,
  },
  images: {
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [new URL(stagingPhotosUrl), new URL(productionPhotosUrl)],
  },
};

/** The scripts of the check go through this site, but only Vercel answers them. */
const isBotCheckOn = process.env.NEXT_PUBLIC_BOT_CHECK === 'on';

export default withNextIntl(isBotCheckOn ? withBotId(nextConfig) : nextConfig);
