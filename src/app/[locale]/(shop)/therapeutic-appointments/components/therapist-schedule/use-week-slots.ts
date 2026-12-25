import { useEffect, useState } from 'react';

import type { ScheduledAppointmentSlot } from '@/features/appointments/types';
import { refreshWhileVisible } from '@/lib/refresh-while-visible';

interface UseWeekSlotsOptions {
  weekStart: string;
  initialWeekStart: string;
  initialSlots: ScheduledAppointmentSlot[];
}

export function useWeekSlots({
  weekStart,
  initialWeekStart,
  initialSlots,
}: UseWeekSlotsOptions) {
  const [loadedWeekStart, setLoadedWeekStart] = useState(initialWeekStart);
  const [refreshCount, setRefreshCount] = useState(0);
  const [slots, setSlots] = useState(initialSlots);
  const [isUnavailable, setIsUnavailable] = useState(false);

  useEffect(() => {
    let isActive = true;
    let latestRequest = 0;

    const loadSlots = async () => {
      const requestNumber = ++latestRequest;

      try {
        const response = await fetch(
          `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
          { cache: 'no-store' },
        );
        if (!response.ok) throw new Error('Failed to refresh availability');

        const currentSlots: ScheduledAppointmentSlot[] = await response.json();
        if (isActive && requestNumber === latestRequest) {
          setSlots(currentSlots);
          setLoadedWeekStart(weekStart);
          setIsUnavailable(false);
        }
      } catch (error) {
        if (isActive && requestNumber === latestRequest) {
          console.error('Error refreshing appointment availability:', error);
          setIsUnavailable(true);
        }
      }
    };

    void loadSlots();
    const stopRefreshing = refreshWhileVisible(() => void loadSlots(), 30_000);

    return () => {
      isActive = false;
      stopRefreshing();
    };
  }, [refreshCount, weekStart]);

  return {
    slots,
    isLoading: loadedWeekStart !== weekStart,
    isUnavailable,
    setSlots,
    refresh: () => setRefreshCount((currentCount) => currentCount + 1),
  };
}
