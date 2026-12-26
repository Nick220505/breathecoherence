import '../globals.css';

import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';

import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/sonner';
import { routing } from '@/i18n/routing';
import { fontClassName } from '@/lib/fonts';
import { COMPANY_NAME, PRODUCTION_URL } from '@/lib/site';
import { getOpenGraph, SITE_LOGO_PATH } from '@/lib/site-metadata';

import { ChatBot } from './components/chat-bot';
import { DashboardMarker } from './components/dashboard-marker';
import { Footer } from './components/footer';
import { Header } from './components/header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('LocaleLayout');

  return {
    metadataBase: new URL(PRODUCTION_URL),
    title: {
      template: `%s | ${COMPANY_NAME}`,
      default: t('title'),
    },
    description: t('description'),
    openGraph: getOpenGraph(),
    icons: {
      icon: { url: SITE_LOGO_PATH, type: 'image/png' },
      apple: SITE_LOGO_PATH,
    },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

interface LocaleLayoutProps {
  children: React.ReactNode;
}

export default async function LocaleLayout({
  children,
}: Readonly<LocaleLayoutProps>) {
  const locale = await getLocale();
  const t = await getTranslations('LocaleLayout');

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={fontClassName}>
        <Providers>
          <div className="bg-background text-foreground group/site relative isolate flex min-h-screen flex-col">
            <a
              href="#content"
              className="bg-primary text-primary-foreground sr-only z-60 rounded-full px-5 py-2 font-medium focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
            >
              {t('skipToContent')}
            </a>
            <Suspense>
              <DashboardMarker />
            </Suspense>
            <Header />
            <main id="content" className="flex-1">
              {children}
            </main>
            <div className="group-has-data-dashboard/site:hidden">
              <Footer />
              <ChatBot />
            </div>
          </div>
          <Toaster
            closeButton
            richColors
            position="top-center"
            offset={{ top: 76 }}
            mobileOffset={{ top: 72 }}
          />
        </Providers>
      </body>
    </html>
  );
}
