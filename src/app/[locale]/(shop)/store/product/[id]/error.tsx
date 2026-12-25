'use client';

import { useEffect } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface ProductErrorProps {
  error: Error & { digest?: string };
  retry: () => void;
}

export default function ProductError({
  error,
  retry,
}: Readonly<ProductErrorProps>) {
  const t = useTranslations('ProductError');

  useEffect(() => {
    console.error('Product page error:', error);
  }, [error]);

  return (
    <div className="from-background via-background/80 to-background min-h-screen bg-linear-to-b">
      <div className="container mx-auto flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
        <div className="space-y-8">
          <div className="enter-zoom animation-delay-200 bg-destructive/10 text-destructive mx-auto flex h-24 w-24 items-center justify-center rounded-full">
            <AlertCircle className="h-12 w-12" />
          </div>

          <div className="space-y-4">
            <h1 className="enter-rise animation-delay-300 to-brand-600 dark:to-brand-400 from-destructive bg-linear-to-r bg-clip-text pb-1 text-4xl leading-tight font-bold text-transparent md:text-5xl">
              {t('title')}
            </h1>

            <p className="enter-rise animation-delay-400 text-muted-foreground mx-auto max-w-md text-lg">
              {t('description')}
            </p>

            {error.digest && (
              <p className="enter-rise animation-delay-450 text-muted-foreground mx-auto max-w-md text-sm">
                {t('errorCode')}: {error.digest}
              </p>
            )}
          </div>

          <div className="enter-rise animation-delay-500 flex flex-wrap items-center justify-center gap-4">
            <Button
              onClick={retry}
              variant="brand"
              className="transform shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-xl"
            >
              <RefreshCw />
              {t('tryAgain')}
            </Button>

            <Link
              href="/store"
              className={cn(
                buttonVariants({ variant: 'outline' }),
                'border-brand-200 hover:text-brand-700 dark:border-brand-900/50 dark:hover:text-brand-400 bg-white/50 backdrop-blur-sm transition-all duration-300 hover:bg-white/80 dark:bg-black/50 dark:hover:bg-black/80',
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
