import { getTranslations } from 'next-intl/server';

import { TablePageLoading } from '../components/table-page-loading';

export default async function ActivityLoading() {
  const t = await getTranslations('ActivityLoading');

  return <TablePageLoading title={t('title')} />;
}
