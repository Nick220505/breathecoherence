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
  const [openCount, setOpenCount] = useState(0);

  const openEmptyForm = () => {
    setOpenCount((currentCount) => currentCount + 1);
    setIsOpen(true);
  };

  return (
    <>
      <Button onClick={openEmptyForm}>
        <Plus />
        {t('addProduct')}
      </Button>

      <ProductFormDialog
        key={openCount}
        categories={categories}
        open={isOpen}
        onOpenChange={setIsOpen}
      />
    </>
  );
}
