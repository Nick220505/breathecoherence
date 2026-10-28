import { createNavigation } from 'next-intl/navigation';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['en', 'es'] as const,
  defaultLocale: 'en',
  pathnames: {
    '/': '/',
    '/store': {
      en: '/store',
      es: '/tienda',
    },
    '/store/custom-blend': {
      en: '/store/custom-blend',
      es: '/tienda/mezcla-personalizada',
    },
    '/store/flower-essences': {
      en: '/store/flower-essences',
      es: '/tienda/esencias-florales',
    },
    '/store/product/[id]': {
      en: '/store/product/[id]',
      es: '/tienda/producto/[id]',
    },
    '/therapeutic-appointments': {
      en: '/therapeutic-appointments',
      es: '/citas-terapeuticas',
    },
    '/login': {
      en: '/login',
      es: '/iniciar-sesion',
    },
    '/register': {
      en: '/register',
      es: '/registrarse',
    },
    '/verify': {
      en: '/verify',
      es: '/verificar',
    },
    '/forgot-password': {
      en: '/forgot-password',
      es: '/olvide-contrasena',
    },
    '/reset-password': {
      en: '/reset-password',
      es: '/restablecer-contrasena',
    },
    '/checkout': {
      en: '/checkout',
      es: '/pagar',
    },
    '/dashboard': '/dashboard',
    '/dashboard/products': {
      en: '/dashboard/products',
      es: '/dashboard/productos',
    },
    '/dashboard/categories': {
      en: '/dashboard/categories',
      es: '/dashboard/categorias',
    },
    '/dashboard/orders': {
      en: '/dashboard/orders',
      es: '/dashboard/ordenes',
    },
    '/dashboard/users': {
      en: '/dashboard/users',
      es: '/dashboard/usuarios',
    },
    '/account/orders': {
      en: '/account/orders',
      es: '/cuenta/pedidos',
    },
    '/account/orders/[id]': {
      en: '/account/orders/[id]',
      es: '/cuenta/pedidos/[id]',
    },
    '/account': {
      en: '/account',
      es: '/cuenta',
    },
    '/checkout/success': {
      en: '/checkout/success',
      es: '/pago/exitoso',
    },
  },
});

export const { Link, redirect, usePathname, useRouter, getPathname } =
  createNavigation(routing);
