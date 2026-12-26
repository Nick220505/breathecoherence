import { getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

import { BreathingFigure } from './breathing-figure';

export async function HeroSection() {
  const t = await getTranslations('HeroSection');

  return (
    <section className="overflow-hidden border-b">
      <div className="page-container grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-20">
        <div className="max-w-xl space-y-7">
          <h1 className="text-[2.75rem] leading-[1.05] font-medium tracking-tight sm:text-6xl xl:text-7xl">
            {t('title')}
          </h1>
          <p className="text-muted-foreground max-w-md text-lg leading-relaxed text-pretty">
            {t('subtitle')}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/store" className={buttonVariants({ size: 'lg' })}>
              {t('shop')}
            </Link>
            <Link
              href="/therapeutic-appointments"
              className={buttonVariants({ variant: 'outline', size: 'lg' })}
            >
              {t('book')}
            </Link>
          </div>
        </div>
        <BreathingFigure />
      </div>
    </section>
  );
}
