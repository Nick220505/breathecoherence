import { NextRequest } from 'next/server';
import { describe, expect, test } from 'vitest';

import proxy from './proxy';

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
