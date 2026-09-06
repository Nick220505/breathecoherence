import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { CategoryTable } from './components/category-table';
import { CreateCategoryButton } from './components/create-category-button';
import { categoryService } from '@/features/categories/service';
import type { Locale } from '@/i18n/routing';

export default async function CategoriesPage() {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations('CategoriesPage');
  const categories = await categoryService.getAll(locale);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>{t('title')}</CardTitle>
          <CreateCategoryButton />
        </div>
      </CardHeader>
      <CardContent>
        <CategoryTable categories={categories} />
      </CardContent>
    </Card>
  );
}
