'use client';

import { useEffect } from 'react';

import { useRouter } from '@/i18n/navigation';
import { refreshWhileVisible } from '@/lib/refresh-while-visible';

const REFRESH_INTERVAL_MILLISECONDS = 30_000;

export function AutoRefresh() {
  const router = useRouter();

  useEffect(
    () =>
      refreshWhileVisible(() => {
        if (navigator.onLine) router.refresh();
      }, REFRESH_INTERVAL_MILLISECONDS),
    [router],
  );

  return null;
}
