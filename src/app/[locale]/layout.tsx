import '../globals.css';

import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { getLocale, getTranslations } from 'next-intl/server';

import { Providers } from '@/components/providers';
import { Toaster } from '@/components/ui/sonner';
import { COMPANY_NAME, PRODUCTION_URL } from '@/features/auth/constants';
import { routing } from '@/i18n/routing';
import { getCurrentYear } from '@/lib/current-year';
import { getOpenGraph, SITE_LOGO_PATH } from '@/lib/site-metadata';

import { ChatBot } from './components/chat-bot';
import { Footer } from './components/footer';
import { Header } from './components/header';

const inter = Inter({ subsets: ['latin'] });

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
  const currentYear = await getCurrentYear();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={inter.className}>
        <Providers>
          <div className="bg-background text-foreground relative flex min-h-screen flex-col">
            <Header />
            <main className="flex-1 pt-16">{children}</main>
            <Footer currentYear={currentYear} />
          </div>
          <Toaster closeButton richColors position="top-center" />
          <ChatBot />
        </Providers>
      </body>
    </html>
  );
}
