'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { ProductFormDialog } from './product-form-dialog';

export function CreateProductButton() {
  const t = useTranslations('CreateProductButton');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus />
        {t('addProduct')}
      </Button>

      {isOpen && <ProductFormDialog open onOpenChange={setIsOpen} />}
    </>
  );
}
