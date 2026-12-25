import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

const stagingPhotosUrl =
  'https://wbym38f3xx6p9res.public.blob.vercel-storage.com/products/**';
const productionPhotosUrl =
  'https://vv1nhql3imzy2uy8.public.blob.vercel-storage.com/products/**';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: false,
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
