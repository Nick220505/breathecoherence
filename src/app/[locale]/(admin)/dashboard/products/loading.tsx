import { getTranslations } from 'next-intl/server';

import { TablePageLoading } from '../components/table-page-loading';

export default async function ProductsLoading() {
  const t = await getTranslations('ProductsLoading');

  return <TablePageLoading title={t('title')} />;
}
