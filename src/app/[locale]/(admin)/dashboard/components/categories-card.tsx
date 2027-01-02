import { Folder } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { categoryService } from '@/features/categories/service';

import { StatCard } from './stat-card';

export async function CategoriesCard() {
  const t = await getTranslations('CategoriesCard');
  const categoryCount = await categoryService.getCount();

  return (
    <StatCard
      label={t('categoriesLabel')}
      value={categoryCount}
      icon={Folder}
    />
  );
}
