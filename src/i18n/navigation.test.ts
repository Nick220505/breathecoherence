import { describe, expect, test, vi } from 'vitest';

import { getPathname, redirect } from './navigation';

const { nextRedirect } = vi.hoisted(() => ({ nextRedirect: vi.fn() }));

vi.mock('next/navigation', async (importActual) => ({
  ...(await importActual<typeof import('next/navigation')>()),
  redirect: nextRedirect,
}));

const cube = {
  pathname: '/store/product/[id]' as const,
  params: { id: 'cube' },
};

describe('navigation', () => {
  test('gives the address of a page in each language', () => {
    expect(getPathname({ href: '/store', locale: 'en' })).toBe('/en/store');
    expect(getPathname({ href: '/store', locale: 'es' })).toBe('/es/tienda');
    expect(getPathname({ href: cube, locale: 'es' })).toBe(
      '/es/tienda/producto/cube',
    );
  });

  test('sends the visitor to the page in the language that was asked', () => {
    redirect({ href: '/login', locale: 'es' });

    expect(nextRedirect).toHaveBeenCalledExactlyOnceWith('/es/iniciar-sesion');
  });
});
