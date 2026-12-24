'use client';

import { useEffect } from 'react';

import { useRouter } from '@/i18n/navigation';

const REFRESH_INTERVAL_MILLISECONDS = 30_000;

export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine)
        router.refresh();
    };

    const intervalId = window.setInterval(
      refreshWhenVisible,
      REFRESH_INTERVAL_MILLISECONDS,
    );
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [router]);

  return null;
}
