import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { authService } from '@/features/auth/service';
import { categoryService } from '@/features/categories/service';
import { redirect } from '@/i18n/navigation';

import { CategoryTable } from './components/category-table';
import { CreateCategoryButton } from './components/create-category-button';

export default async function CategoriesPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (session?.user?.role !== 'ADMIN' && session?.user?.role !== 'EMPLOYEE') {
    return redirect({ href: '/', locale });
  }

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
