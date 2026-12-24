import type { MetadataRoute } from 'next';

import { PRODUCTION_URL } from '@/features/auth/constants';

export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV !== 'production') {
    return { rules: { userAgent: '*', disallow: '/' } };
  }

  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${PRODUCTION_URL}/sitemap.xml`,
  };
}
