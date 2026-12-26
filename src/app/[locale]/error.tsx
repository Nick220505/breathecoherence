'use client';

import { CircleAlert, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { StatusPage } from '@/components/status-page';
import { Button, buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

interface LocaleErrorProps {
  error: unknown;
  retry: () => void;
}

export default function LocaleError({ retry }: Readonly<LocaleErrorProps>) {
  const t = useTranslations('LocaleError');

  return (
    <StatusPage
      isError
      icon={<CircleAlert />}
      title={t('title')}
      description={<p>{t('description')}</p>}
    >
      <Button onClick={retry}>
        <RefreshCw />
        {t('tryAgain')}
      </Button>
      <Link href="/" className={buttonVariants({ variant: 'outline' })}>
        {t('backToHome')}
      </Link>
    </StatusPage>
  );
}
