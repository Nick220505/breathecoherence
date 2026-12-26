import { getTranslations } from 'next-intl/server';

import { TablePageLoading } from '../components/table-page-loading';

export default async function OrdersLoading() {
  const t = await getTranslations('OrdersLoading');

  return <TablePageLoading title={t('title')} />;
}
