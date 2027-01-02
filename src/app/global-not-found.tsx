import './globals.css';

import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';

import { BrandMark } from '@/components/brand-mark';
import { fontClassName } from '@/lib/fonts';
import { resolveLocale } from '@/lib/locale';
import { COMPANY_NAME } from '@/lib/site';

export const instant = false;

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
      <body className={fontClassName}>
        <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
          <BrandMark className="text-brand h-24 w-auto" />
          <p className="text-muted-foreground font-medium">404</p>
          <h1 className="text-4xl font-medium">{t('title')}</h1>
          <p className="text-muted-foreground max-w-md">{t('description')}</p>
        </main>
      </body>
    </html>
  );
}
