'use client';

import { useEffect, useEffectEvent } from 'react';
import { useLocale } from 'next-intl';

import { authClient } from '@/lib/auth-client';

export function LocaleSaver() {
  const locale = useLocale();
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;

  const saveLocale = useEffectEvent(async () => {
    if (session?.user.locale === locale) return;

    try {
      const { error } = await authClient.updateUser({ locale });
      if (error) console.error('Error saving the language:', error);
    } catch (error) {
      console.error('Error saving the language:', error);
    }
  });

  useEffect(() => {
    if (userId) void saveLocale();
  }, [locale, userId]);

  return null;
}
