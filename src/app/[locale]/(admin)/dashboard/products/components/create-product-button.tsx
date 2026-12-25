'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { Category } from '@/features/categories/schema';

import { ProductFormDialog } from './product-form-dialog';

interface CreateProductButtonProps {
  categories: Category[];
}

export function CreateProductButton({
  categories,
}: Readonly<CreateProductButtonProps>) {
  const t = useTranslations('CreateProductButton');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus />
        {t('addProduct')}
      </Button>

      {isOpen && (
        <ProductFormDialog
          categories={categories}
          open
          onOpenChange={setIsOpen}
        />
      )}
    </>
  );
}
