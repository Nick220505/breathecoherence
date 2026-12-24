import type { NextConfig } from 'next';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

const stagingPhotosUrl =
  'https://wbym38f3xx6p9res.public.blob.vercel-storage.com/products/**';
const productionPhotosUrl =
  'https://vv1nhql3imzy2uy8.public.blob.vercel-storage.com/products/**';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: false,
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Googlebot`),
  experimental: {
    globalNotFound: true,
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [new URL(stagingPhotosUrl), new URL(productionPhotosUrl)],
  },
};

export default withNextIntl(nextConfig);
