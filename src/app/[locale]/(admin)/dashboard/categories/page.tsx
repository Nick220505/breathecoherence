import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { hasPermission } from '@/features/auth/permissions';
import { authService } from '@/features/auth/service';
import { categoryService } from '@/features/categories/service';
import { redirect } from '@/i18n/navigation';

import { CategoryTable } from './components/category-table';
import { CreateCategoryButton } from './components/create-category-button';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('CategoriesPage');

  return { title: t('title') };
}

export default async function CategoriesPage() {
  const locale = await getLocale();
  const session = await authService.getSession();

  if (!hasPermission(session?.user.role, { dashboard: ['view'] })) {
    return redirect({ href: '/', locale });
  }

  const t = await getTranslations('CategoriesPage');
  const categories = await categoryService.getAll(locale);
  const canManageCategories = hasPermission(session?.user.role, {
    category: ['manage'],
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>
            <h1>{t('title')}</h1>
          </CardTitle>
          {canManageCategories && <CreateCategoryButton />}
        </div>
      </CardHeader>
      <CardContent>
        <CategoryTable
          categories={categories}
          canManageCategories={canManageCategories}
        />
      </CardContent>
    </Card>
  );
}
