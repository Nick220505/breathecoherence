import { useEffect, useState } from 'react';

import { refreshWhileVisible } from '@/lib/refresh-while-visible';

const MAX_REQUEST_WAIT_MS = 30_000;

interface UsePolledWeekOptions<Week> {
  weekStart: string;
  initialWeekStart: string;
  initialWeek: Week;
  intervalMilliseconds: number;
  loadWeek: (weekStart: string, signal: AbortSignal) => Promise<Week>;
}

export function usePolledWeek<Week>({
  weekStart,
  initialWeekStart,
  initialWeek,
  intervalMilliseconds,
  loadWeek,
}: UsePolledWeekOptions<Week>) {
  const [week, setWeek] = useState(initialWeek);
  const [loadedWeekStart, setLoadedWeekStart] = useState(initialWeekStart);
  const [refreshCount, setRefreshCount] = useState(0);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let controller = new AbortController();
    let requestStartedAt: number | null = null;

    const load = async () => {
      controller.abort();
      controller = new AbortController();
      const { signal } = controller;
      requestStartedAt = Date.now();

      try {
        const latestWeek = await loadWeek(weekStart, signal);
        if (signal.aborted) return;

        setWeek(() => latestWeek);
        setLoadedWeekStart(weekStart);
        setHasError(false);
      } catch (error) {
        if (signal.aborted) return;

        console.error(`Error loading the week of ${weekStart}:`, error);
        setHasError(true);
      }
      requestStartedAt = null;
    };

    const loadUnlessWaiting = () => {
      const isWaiting =
        requestStartedAt !== null &&
        Date.now() - requestStartedAt < MAX_REQUEST_WAIT_MS;
      if (!isWaiting) void load();
    };

    void load();
    const stopRefreshing = refreshWhileVisible(
      loadUnlessWaiting,
      intervalMilliseconds,
    );

    return () => {
      controller.abort();
      stopRefreshing();
    };
  }, [weekStart, refreshCount, loadWeek, intervalMilliseconds]);

  return {
    week,
    isLoading: loadedWeekStart !== weekStart,
    hasError,
    setWeek,
    refresh: () => setRefreshCount((currentCount) => currentCount + 1),
  };
}
