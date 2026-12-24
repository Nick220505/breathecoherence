'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { CategoryFormDialog } from './category-form-dialog';

export function CreateCategoryButton() {
  const t = useTranslations('CreateCategoryButton');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        {t('addCategory')}
      </Button>

      <CategoryFormDialog open={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
