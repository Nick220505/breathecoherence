import { afterEach, describe, expect, test, vi } from 'vitest';

import robots from './robots';

describe('robots.txt', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('lets search engines read the live store', () => {
    vi.stubEnv('VERCEL_ENV', 'production');

    expect(robots()).toEqual({
      rules: { userAgent: '*', allow: '/', disallow: '/api/' },
      sitemap: 'https://www.breathecoherence.com/sitemap.xml',
    });
  });

  test.each(['preview', 'development', undefined])(
    'keeps search engines out when the environment is %s',
    (environment) => {
      vi.stubEnv('VERCEL_ENV', environment);

      expect(robots()).toEqual({ rules: { userAgent: '*', disallow: '/' } });
    },
  );
});
