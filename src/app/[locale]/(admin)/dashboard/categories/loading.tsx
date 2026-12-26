import { getTranslations } from 'next-intl/server';

import { TablePageLoading } from '../components/table-page-loading';

export default async function CategoriesLoading() {
  const t = await getTranslations('CategoriesLoading');

  return <TablePageLoading title={t('title')} />;
}
