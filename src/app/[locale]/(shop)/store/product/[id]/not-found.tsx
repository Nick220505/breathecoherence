import { ArrowLeft, PackageX } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { StatusPage } from '@/components/status-page';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/i18n/navigation';

export default async function ProductNotFound() {
  const t = await getTranslations('ProductNotFound');

  return (
    <StatusPage
      icon={<PackageX />}
      title={t('title')}
      description={<p>{t('description')}</p>}
    >
      <Link href="/store" className={buttonVariants()}>
        <ArrowLeft />
        {t('backToStore')}
      </Link>
    </StatusPage>
  );
}
