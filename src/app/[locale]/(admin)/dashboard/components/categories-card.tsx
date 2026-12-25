import { Folder } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { categoryService } from '@/features/categories/service';

export async function CategoriesCard() {
  const t = await getTranslations('CategoriesCard');
  const categoryCount = await categoryService.getCount();

  return (
    <div className="bg-card flex items-center justify-center gap-6 rounded-lg border p-6 shadow-sm transition-all hover:shadow-md max-[475px]:flex-col max-[475px]:gap-3">
      <div className="bg-success flex h-12 w-12 items-center justify-center rounded-full">
        <Folder className="text-success-foreground h-6 w-6" />
      </div>
      <div className="text-center">
        <div className="text-3xl font-bold">{categoryCount}</div>
        <div className="text-muted-foreground text-sm font-medium">
          {t('categoriesLabel')}
        </div>
      </div>
    </div>
  );
}
