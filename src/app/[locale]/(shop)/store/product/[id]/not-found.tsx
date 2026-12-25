import { ArrowLeft, PackageX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export default async function ProductNotFound() {
  const t = await getTranslations('ProductNotFound');

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
        <div className="space-y-8">
          <div className="enter-zoom animation-delay-200 bg-brand-100 text-brand-600 dark:bg-brand-900/30 dark:text-brand-400 mx-auto flex h-24 w-24 items-center justify-center rounded-full">
            <PackageX className="h-12 w-12" />
          </div>

          <div className="space-y-4">
            <h1 className="enter-rise animation-delay-300 text-brand-gradient pb-1 text-4xl leading-tight font-bold md:text-5xl">
              {t('title')}
            </h1>

            <p className="enter-rise animation-delay-400 text-muted-foreground mx-auto max-w-md text-lg">
              {t('description')}
            </p>
          </div>

          <div className="enter-rise animation-delay-500">
            <Link
              href="/store"
              className={cn(
                buttonVariants({ variant: 'brand' }),
                'transform shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-xl',
              )}
            >
              <ArrowLeft />
              {t('backToStore')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
