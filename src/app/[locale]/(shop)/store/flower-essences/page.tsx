import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import { getCategoryHref } from '@/features/categories/category-link';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { Link } from '@/i18n/navigation';
import { getPageAlternates } from '@/lib/site-metadata';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('FlowerEssencesPage');

  return {
    title: t('title'),
    description: t('metadataDescription'),
    alternates: getPageAlternates(locale, () => '/store/flower-essences'),
  };
}

export default function FlowerEssencesPage() {
  const locale = useLocale();
  const t = useTranslations('FlowerEssencesPage');

  return (
    <div className="from-background to-background/80 min-h-screen bg-linear-to-b">
      <div className="container mx-auto px-4 py-12">
        <div className="mx-auto max-w-4xl space-y-12">
          <div className="space-y-4 text-center">
            <h1 className="text-brand-gradient text-4xl leading-normal font-bold md:text-5xl lg:text-6xl">
              {t('title')}
            </h1>
            <div className="bg-brand-gradient mx-auto h-1 w-24 rounded-full" />
          </div>

          <div className="prose dark:prose-invert max-w-none space-y-8">
            <div className="border-brand-500/10 rounded-lg border bg-white/5 p-6 shadow-lg backdrop-blur-xs">
              <p className="text-lg leading-relaxed">{t('introduction')}</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="border-brand-500/10 rounded-lg border bg-white/5 p-6 shadow-lg backdrop-blur-xs">
                <h2 className="text-brand-500 dark:text-brand-400 mb-4 text-xl font-semibold">
                  {t('energy.title')}
                </h2>
                <p className="text-base leading-relaxed">
                  {t('energy.description')}
                </p>
              </div>

              <div className="border-brand-500/10 rounded-lg border bg-white/5 p-6 shadow-lg backdrop-blur-xs">
                <h2 className="text-brand-accent-500 dark:text-brand-accent-400 mb-4 text-xl font-semibold">
                  {t('healing.title')}
                </h2>
                <p className="text-base leading-relaxed">
                  {t('healing.description')}
                </p>
              </div>
            </div>

            <div className="border-brand-500/10 rounded-lg border bg-white/5 p-6 shadow-lg backdrop-blur-xs">
              <p className="text-lg leading-relaxed">{t('benefits')}</p>
            </div>
          </div>

          <div className="flex flex-col items-center space-y-6 pt-8">
            <div className="via-brand-500/20 h-px w-full max-w-xs bg-linear-to-r from-transparent to-transparent" />
            <Link
              href={getCategoryHref(locale, FLOWER_ESSENCE_SLUG)}
              className={cn(
                buttonVariants({ variant: 'brand', size: 'lg' }),
                'h-auto px-8 py-6 text-lg shadow-lg',
              )}
            >
              {t('cta')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
