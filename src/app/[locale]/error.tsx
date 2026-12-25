'use client';

import { CircleAlert, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

interface LocaleErrorProps {
  error: unknown;
  retry: () => void;
}

export default function LocaleError({ retry }: Readonly<LocaleErrorProps>) {
  const t = useTranslations('LocaleError');

  return (
    <div className="container mx-auto flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 py-12 text-center">
      <div className="bg-destructive/10 text-destructive flex size-20 items-center justify-center rounded-full">
        <CircleAlert className="size-10" />
      </div>
      <div className="space-y-3">
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground mx-auto max-w-md">
          {t('description')}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Button variant="brand" onClick={retry}>
          <RefreshCw />
          {t('tryAgain')}
        </Button>
        <Link href="/" className={buttonVariants({ variant: 'outline' })}>
          {t('backToHome')}
        </Link>
      </div>
    </div>
  );
}
