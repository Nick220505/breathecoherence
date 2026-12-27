import { afterEach, expect, test, vi } from 'vitest';

import { buildScriptPolicy } from './script-policy';

const getDirective = (name: string) =>
  buildScriptPolicy(['https://photos.test'])
    .split('; ')
    .find((directive) => directive.startsWith(`${name} `));

afterEach(() => {
  vi.unstubAllEnvs();
});

test('allows the scripts of the site and of the payment providers only', () => {
  vi.stubEnv('NODE_ENV', 'production');

  expect(getDirective('script-src')).toBe(
    "script-src 'self' 'unsafe-inline' https://js.stripe.com https://*.js.stripe.com https://*.paypal.com https://*.paypalobjects.com",
  );
  expect(getDirective('default-src')).toBe("default-src 'self'");
  expect(getDirective('img-src')).toContain('https://photos.test');
});

test('no other site can show the pages inside its own', () => {
  expect(getDirective('frame-ancestors')).toBe("frame-ancestors 'self'");
  expect(getDirective('object-src')).toBe("object-src 'none'");
});

test('allows eval only in development, where React needs it', () => {
  vi.stubEnv('NODE_ENV', 'development');
  expect(getDirective('script-src')).toContain("'unsafe-eval'");

  vi.stubEnv('NODE_ENV', 'production');
  expect(getDirective('script-src')).not.toContain("'unsafe-eval'");
});
