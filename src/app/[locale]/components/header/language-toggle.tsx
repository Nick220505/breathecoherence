'use client';

import { useParams } from 'next/navigation';
import { Check, Globe } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations, type Locale } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

type Pathname = keyof typeof routing.pathnames;

export function LanguageToggle() {
  const t = useTranslations('LanguageToggle');
  const router = useRouter();
  const pathname = usePathname();
  const currentLocale = useLocale();
  const { id } = useParams<{ id?: string }>();

  const isDynamicPathname = (
    currentPathname: Pathname,
  ): currentPathname is Extract<Pathname, `${string}[id]${string}`> =>
    currentPathname.includes('[id]');

  const handleLanguageChange = (newLanguage: Locale) => {
    const query = Object.fromEntries(
      new URLSearchParams(window.location.search),
    );

    if (isDynamicPathname(pathname)) {
      if (id) {
        router.replace(
          { pathname, params: { id }, query },
          { locale: newLanguage },
        );
      }
      return;
    }

    router.replace({ pathname, query }, { locale: newLanguage });
  };

  return (
    <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={t('toggleLanguage')}>
            <Globe className="h-[1.2rem] w-[1.2rem]" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          {routing.locales.map((locale) => (
            <DropdownMenuItem
              key={locale}
              onClick={() => handleLanguageChange(locale)}
              className="hover:bg-accent/50 focus:bg-accent flex cursor-pointer items-center justify-between"
              aria-label={t(`languages.${locale}.label`)}
              aria-current={currentLocale === locale ? 'true' : undefined}
            >
              <div className="flex items-center gap-2">
                <span className="text-base" aria-hidden="true">
                  {t(`languages.${locale}.flag`)}
                </span>
                <span>{t(`languages.${locale}.name`)}</span>
              </div>
              {currentLocale === locale && (
                <Check className="h-4 w-4" aria-hidden="true" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </motion.div>
  );
}
