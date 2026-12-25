import { getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export async function CTASection() {
  const t = await getTranslations('CTASection');

  return (
    <section className="from-background/80 to-background bg-linear-to-b py-24">
      <div className="container mx-auto px-4 text-center">
        <div className="reveal-on-scroll mx-auto max-w-3xl space-y-8">
          <h2 className="text-brand-gradient text-3xl font-bold md:text-4xl">
            {t('title')}
          </h2>
          <p className="text-muted-foreground text-xl leading-relaxed">
            {t('description')}
          </p>
          <div className="via-brand-500/20 mx-auto h-px w-full max-w-xs bg-linear-to-r from-transparent to-transparent" />
          <div className="flex justify-center gap-4 pt-4">
            <Link
              href="/store"
              className={cn(
                buttonVariants({ variant: 'brand', size: 'lg' }),
                'dark:from-brand-500 dark:to-brand-accent-500 dark:hover:from-brand-600 dark:hover:to-brand-accent-600 h-auto transform px-8 py-6 text-lg shadow-lg transition-transform duration-300 hover:scale-105',
              )}
            >
              {t('shop')}
            </Link>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: 'outline', size: 'lg' }),
                'border-brand-500/20 hover:bg-brand-500/10 h-auto transform px-8 py-6 text-lg transition-transform duration-300 hover:scale-105',
              )}
            >
              {t('signin')}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
