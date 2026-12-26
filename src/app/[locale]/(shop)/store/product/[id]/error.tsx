'use client';

import { useEffect } from 'react';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StatusPage } from '@/components/status-page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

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
    <StatusPage
      isError
      icon={<AlertCircle />}
      title={t('title')}
      description={
        <>
          <p>{t('description')}</p>
          {error.digest && (
            <p className="text-sm">
              {t('errorCode')}: {error.digest}
            </p>
          )}
        </>
      }
    >
      <Button onClick={retry}>
        <RefreshCw />
        {t('tryAgain')}
      </Button>
      <Link href="/store" className={buttonVariants({ variant: 'outline' })}>
        <ArrowLeft />
        {t('backToStore')}
      </Link>
    </StatusPage>
  );
}
