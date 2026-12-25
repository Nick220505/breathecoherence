import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export async function HeroSection() {
  const t = await getTranslations('HeroSection');

  return (
    <section className="from-background via-background/80 to-background relative overflow-hidden bg-linear-to-b py-24">
      <div className="container mx-auto px-4 text-center">
        <div className="enter-zoom mb-12 flex justify-center">
          <Image
            src="/images/BC-logo-transp-120.png"
            alt="Breathe Coherence"
            width={120}
            height={120}
            className="h-[200px] w-[200px] dark:invert"
            preload
          />
        </div>
        <div className="mx-auto max-w-4xl space-y-6">
          <h1 className="enter-rise text-brand-gradient px-4 text-4xl leading-normal font-bold md:text-5xl lg:text-6xl">
            {t('title')}
          </h1>
          <div className="enter-rise bg-brand-gradient animation-delay-200 mx-auto h-1 w-24 rounded-full" />
          <p className="enter-rise animation-delay-400 mx-auto max-w-2xl px-4 text-xl leading-relaxed text-gray-600 dark:text-gray-300">
            {t('subtitle')}
          </p>
          <div className="enter-rise animation-delay-600 pt-8">
            <Button
              variant="brand"
              size="lg"
              className="dark:from-brand-500 dark:to-brand-accent-500 dark:hover:from-brand-600 dark:hover:to-brand-accent-600 h-auto transform px-8 py-6 text-lg shadow-lg transition-transform duration-300 hover:scale-105"
              asChild
            >
              <Link href="/store">{t('cta')}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
