import type { Metadata } from 'next';
import { useLocale, useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { FlowerFigure } from '@/components/product-image/flower-figure';
import { buttonVariants } from '@/components/ui/button';
import { getCategoryHref } from '@/features/categories/category-link';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { Link } from '@/i18n/navigation';
import { getPageAlternates } from '@/lib/site-metadata';
import { cn } from '@/lib/utils';

const SECTIONS = ['energy', 'healing'] as const;
const FIGURE_SEED = 'essence-8';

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
    <article className="page-container space-y-12 pt-6 pb-16 sm:pt-8 sm:pb-24">
      <Breadcrumbs
        links={[{ name: t('store'), href: '/store' }]}
        current={t('title')}
      />
      <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
        <div className="space-y-6">
          <h1 className="text-4xl leading-tight font-medium sm:text-5xl">
            {t('title')}
          </h1>
          <p className="max-w-prose text-lg leading-relaxed text-pretty">
            {t('introduction')}
          </p>
        </div>
        <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-full">
          <FlowerFigure productId={FIGURE_SEED} />
        </div>
      </div>
      <div className="grid gap-10 border-t pt-12 md:grid-cols-2 lg:gap-16">
        {SECTIONS.map((section) => (
          <section key={section} className="space-y-3">
            <h2 className="text-2xl font-medium">{t(`${section}.title`)}</h2>
            <p className="text-muted-foreground max-w-prose leading-relaxed text-pretty">
              {t(`${section}.description`)}
            </p>
          </section>
        ))}
      </div>
      <div className="bg-brand-accent-900 text-brand-accent-50 flex flex-col items-start gap-6 rounded-3xl p-8 sm:p-12">
        <p className="font-heading max-w-3xl text-xl leading-relaxed text-pretty sm:text-2xl">
          {t('benefits')}
        </p>
        <Link
          href={getCategoryHref(locale, FLOWER_ESSENCE_SLUG)}
          className={cn(
            buttonVariants({ size: 'lg' }),
            'bg-pollen text-brand-accent-950 hover:bg-pollen/90',
          )}
        >
          {t('cta')}
        </Link>
      </div>
    </article>
  );
}
