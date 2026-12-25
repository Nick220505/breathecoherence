import { useEffect, useState } from 'react';

import { getWeekStart } from '@/features/appointments/dates';
import type { ScheduledAppointmentSlot } from '@/features/appointments/types';

export function useAvailableHours(therapistId: string, date: string) {
  const [slots, setSlots] = useState<ScheduledAppointmentSlot[]>([]);
  const [refreshCount, setRefreshCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isUnavailable, setIsUnavailable] = useState(false);

  useEffect(() => {
    if (!date) return;

    let isActive = true;

    const loadAvailability = async () => {
      try {
        const response = await fetch(
          `/api/therapeutic-appointments/availability?weekStart=${getWeekStart(date)}`,
          { cache: 'no-store' },
        );
        if (!response.ok)
          throw new Error('Failed to load appointment availability');

        const currentSlots: ScheduledAppointmentSlot[] = await response.json();
        if (isActive) setSlots(currentSlots);
      } catch (error) {
        if (isActive) {
          console.error('Error loading appointment availability:', error);
          setIsUnavailable(true);
        }
      } finally {
        if (isActive) setIsLoading(false);
      }
    };

    void loadAvailability();
    return () => {
      isActive = false;
    };
  }, [date, refreshCount]);

  const clear = () => setSlots([]);

  const reload = () => {
    clear();
    setIsLoading(true);
    setIsUnavailable(false);
    setRefreshCount((currentCount) => currentCount + 1);
  };

  return {
    availableHours: slots
      .filter(
        (slot) =>
          slot.status === 'AVAILABLE' &&
          slot.therapistId === therapistId &&
          slot.appointmentDate === date,
      )
      .map((slot) => slot.hour),
    isLoading,
    isUnavailable,
    clear,
    reload,
  };
}
