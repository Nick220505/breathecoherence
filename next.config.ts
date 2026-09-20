import createNextIntlPlugin from 'next-intl/plugin';
import { withNextOpenApi } from 'next-openapi-gen/next';

import type { NextConfig } from 'next';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
};

export default withNextOpenApi(withNextIntl(nextConfig));
