'use client';

import { useEffect } from 'react';
import { useLocale } from 'next-intl';

import type { UpdateLocale } from '@/features/users/validators';
import { authClient } from '@/lib/auth-client';

export function LocaleSaver() {
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;

    const saveLocale = async () => {
      const language: UpdateLocale = { locale };

      try {
        await fetch('/api/account/locale', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(language),
        });
      } catch (error) {
        console.error('Error saving the language:', error);
      }
    };

    void saveLocale();
  }, [locale, userId]);

  return null;
}
