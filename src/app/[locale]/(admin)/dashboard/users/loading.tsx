import { getTranslations } from 'next-intl/server';

import { TablePageLoading } from '../components/table-page-loading';

export default async function UsersLoading() {
  const t = await getTranslations('UsersLoading');

  return <TablePageLoading title={t('title')} />;
}
