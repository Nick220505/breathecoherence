import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, test } from 'vitest';

import proxy, { config } from './proxy';

const origin = 'http://localhost:3000';

const openPage = (pathname: string, cookie?: string) =>
  proxy(
    new NextRequest(new URL(pathname, origin), {
      headers: cookie ? { cookie } : {},
    }),
  );

describe('proxy', () => {
  test.each([
    ['/en/dashboard', '/en/login'],
    ['/es/dashboard/ordenes', '/es/iniciar-sesion'],
    ['/en/account/orders/order-1', '/en/login'],
    ['/es/cuenta', '/es/iniciar-sesion'],
    ['/es/cuenta/pedidos', '/es/iniciar-sesion'],
  ])('sends a visitor without a session from %s to %s', (pathname, login) => {
    const response = openPage(pathname);

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(`${origin}${login}`);
  });

  test.each([
    'better-auth.session_token=token',
    '__Secure-better-auth.session_token=token',
  ])('lets the page check the session of %s', (cookie) => {
    const response = openPage('/en/dashboard', cookie);

    expect(response.headers.get('location')).toBeNull();
  });

  test.each(['/en', '/en/store', '/es/tienda', '/en/login', '/en/accounting'])(
    'opens the public page %s without a session',
    (pathname) => {
      const response = openPage(pathname);

      expect(response.headers.get('location')).toBeNull();
    },
  );
});

describe('requests from other sites', () => {
  const isChecked = (url: string, headers: Record<string, string> = {}) =>
    unstable_doesMiddlewareMatch({ config, url, headers });

  test.each(['cross-site', 'same-site'])(
    'checks the API requests of a page that is %s',
    (site) => {
      const headers = { 'sec-fetch-site': site };

      expect(isChecked('/api/orders/order-1', headers)).toBe(true);
      expect(isChecked('/api/auth/sign-in/email', headers)).toBe(true);
    },
  );

  test('leaves alone our own pages, the webhooks and the scheduled jobs', () => {
    expect(isChecked('/api/orders', { 'sec-fetch-site': 'same-origin' })).toBe(
      false,
    );
    expect(isChecked('/api/orders', { 'sec-fetch-site': 'none' })).toBe(false);
    expect(isChecked('/api/stripe/webhooks')).toBe(false);
    expect(isChecked('/api/cron/expired-sessions')).toBe(false);
    expect(isChecked('/en/store')).toBe(true);
  });

  const send = (method: string) =>
    proxy(new NextRequest(new URL('/api/orders', origin), { method }));

  test.each(['POST', 'PUT', 'PATCH', 'DELETE'])('rejects a %s', (method) => {
    expect(send(method).status).toBe(403);
  });

  test.each(['GET', 'HEAD', 'OPTIONS'])('lets a %s go on', (method) => {
    expect(send(method).headers.get('x-middleware-next')).toBe('1');
  });
});
