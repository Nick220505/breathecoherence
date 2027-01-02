import type { Metadata } from 'next';
import { getTranslations, getLocale } from 'next-intl/server';

import { PageHeader } from '@/components/page-header';
import { Card, CardContent } from '@/components/ui/card';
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
    <div className="space-y-8">
      <PageHeader title={t('title')}>
        {canManageCategories && <CreateCategoryButton />}
      </PageHeader>
      <Card className="py-2">
        <CardContent className="px-3">
          <CategoryTable
            categories={categories}
            canManageCategories={canManageCategories}
          />
        </CardContent>
      </Card>
    </div>
  );
}
