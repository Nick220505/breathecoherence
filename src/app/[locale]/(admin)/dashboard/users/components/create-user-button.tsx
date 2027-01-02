'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { CreateUserDialog } from './create-user-dialog';

export function CreateUserButton() {
  const t = useTranslations('CreateUserButton');
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus />
        {t('addUser')}
      </Button>

      <CreateUserDialog open={isOpen} onOpenChange={setIsOpen} />
    </>
  );
}
