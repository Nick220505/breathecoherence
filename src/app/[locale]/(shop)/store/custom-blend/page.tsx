import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';

import { Breadcrumbs } from '@/components/breadcrumbs';
import { PageHeader } from '@/components/page-header';
import { buttonVariants } from '@/components/ui/button';
import { FLOWER_ESSENCE_SLUG } from '@/features/categories/constants';
import { productService } from '@/features/products/service';
import { Link } from '@/i18n/navigation';
import { getPageAlternates } from '@/lib/site-metadata';

import { CustomBlendForm } from './components/custom-blend-form';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('CustomBlendPage');

  return {
    title: t('title'),
    description: t('description'),
    alternates: getPageAlternates(locale, () => '/store/custom-blend'),
  };
}

export default async function CustomBlendPage() {
  const locale = await getLocale();
  const t = await getTranslations('CustomBlendPage');

  const flowerEssences = await productService.getByCategory(
    FLOWER_ESSENCE_SLUG,
    locale,
  );

  return (
    <div className="page-container space-y-8 pt-6 pb-16 sm:pt-8 sm:pb-24">
      <Breadcrumbs
        links={[{ name: t('store'), href: '/store' }]}
        current={t('heading')}
      />
      <PageHeader title={t('heading')} description={t('introduction')}>
        <Link
          href="/store/flower-essences"
          className={buttonVariants({ variant: 'outline' })}
        >
          {t('learnMore')}
        </Link>
      </PageHeader>
      <CustomBlendForm flowerEssences={flowerEssences} />
    </div>
  );
}
