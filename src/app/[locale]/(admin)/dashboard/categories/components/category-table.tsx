'use client';

import { useState } from 'react';
import { Edit, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { Category } from '@/features/categories/schema';
import { formatDate } from '@/lib/format-date';

import { CategoryFormDialog } from './category-form-dialog';
import { DeleteCategoryDialog } from './delete-category-dialog';

interface CategoryTableProps {
  categories: Category[];
  canManageCategories: boolean;
}

export function CategoryTable({
  categories,
  canManageCategories,
}: Readonly<CategoryTableProps>) {
  const t = useTranslations('CategoryTable');
  const locale = useLocale();
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null,
  );

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('name')}</TableHead>
            <TableHead>{t('description')}</TableHead>
            <TableHead>{t('createdAt')}</TableHead>
            <TableHead>{t('updatedAt')}</TableHead>
            {canManageCategories && (
              <TableHead className="text-right">{t('actions')}</TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {categories.map((category) => (
            <TableRow key={category.id}>
              <TableCell className="font-medium">{category.name}</TableCell>
              <TableCell>{category.description ?? ''}</TableCell>
              <TableCell>{formatDate(category.createdAt, locale)}</TableCell>
              <TableCell>{formatDate(category.updatedAt, locale)}</TableCell>
              {canManageCategories && (
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            size="icon"
                            aria-label={t('editTooltip')}
                            onClick={() => setEditingCategory(category)}
                          />
                        }
                      >
                        <Edit className="h-4 w-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('editTooltip')}</p>
                      </TooltipContent>
                    </Tooltip>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <Button
                            variant="destructive"
                            size="icon"
                            aria-label={t('deleteTooltip')}
                            onClick={() => setDeletingCategory(category)}
                          />
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>{t('deleteTooltip')}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {editingCategory && (
        <CategoryFormDialog
          category={editingCategory}
          open={!!editingCategory}
          onOpenChange={(open) => !open && setEditingCategory(null)}
        />
      )}

      {deletingCategory && (
        <DeleteCategoryDialog
          category={deletingCategory}
          open={!!deletingCategory}
          onOpenChange={(open) => !open && setDeletingCategory(null)}
        />
      )}
    </>
  );
}
