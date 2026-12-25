import './globals.css';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';

import { resolveLocale } from '@/lib/locale';
import { COMPANY_NAME } from '@/lib/site';

export const instant = false;

const inter = Inter({ subsets: ['latin'] });

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const locale = resolveLocale(requestHeaders.get('x-next-intl-locale'));
  const t = await getTranslations({ locale, namespace: 'GlobalNotFound' });

  return {
    title: `${t('title')} | ${COMPANY_NAME}`,
    description: t('description'),
  };
}

export default async function GlobalNotFound() {
  const requestHeaders = await headers();
  const locale = resolveLocale(requestHeaders.get('x-next-intl-locale'));
  const t = await getTranslations({ locale, namespace: 'GlobalNotFound' });

  return (
    <html lang={locale}>
      <body className={inter.className}>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-muted-foreground text-sm font-medium">404</p>
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="text-muted-foreground max-w-md text-sm">
            {t('description')}
          </p>
        </main>
      </body>
    </html>
  );
}
