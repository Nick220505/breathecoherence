import { useEffect, useState } from 'react';

import type {
  ScheduledAppointmentSlot,
  TherapistAppointmentDetails,
} from '@/features/appointments/types';
import { refreshWhileVisible } from '@/lib/refresh-while-visible';

interface UseAgendaOptions {
  weekStart: string;
  initialWeekStart: string;
  initialSlots: ScheduledAppointmentSlot[];
  initialAppointments: TherapistAppointmentDetails[];
}

export function useAgenda({
  weekStart,
  initialWeekStart,
  initialSlots,
  initialAppointments,
}: UseAgendaOptions) {
  const [loadedWeekStart, setLoadedWeekStart] = useState(initialWeekStart);
  const [refreshCount, setRefreshCount] = useState(0);
  const [appointments, setAppointments] = useState(initialAppointments);
  const [slots, setSlots] = useState(initialSlots);
  const [isOutdated, setIsOutdated] = useState(false);

  useEffect(() => {
    let isActive = true;
    let latestRequest = 0;

    const loadAgenda = async () => {
      const requestNumber = ++latestRequest;

      try {
        const [appointmentsResponse, slotsResponse] = await Promise.all([
          fetch(
            `/api/therapeutic-appointments/therapist-details?weekStart=${weekStart}`,
            { cache: 'no-store' },
          ),
          fetch(
            `/api/therapeutic-appointments/availability?weekStart=${weekStart}`,
            { cache: 'no-store' },
          ),
        ]);
        if (!appointmentsResponse.ok || !slotsResponse.ok)
          throw new Error('Failed to refresh the therapist agenda');

        const currentAppointments: TherapistAppointmentDetails[] =
          await appointmentsResponse.json();
        const currentSlots: ScheduledAppointmentSlot[] =
          await slotsResponse.json();
        if (isActive && requestNumber === latestRequest) {
          setAppointments(currentAppointments);
          setSlots(currentSlots);
          setLoadedWeekStart(weekStart);
          setIsOutdated(false);
        }
      } catch (error) {
        if (isActive && requestNumber === latestRequest) {
          console.error('Error refreshing the therapist agenda:', error);
          setIsOutdated(true);
        }
      }
    };

    const refreshAgenda = () => void loadAgenda();

    refreshAgenda();
    const stopRefreshing = refreshWhileVisible(refreshAgenda, 10_000);
    window.addEventListener('appointments:refresh', refreshAgenda);

    return () => {
      isActive = false;
      stopRefreshing();
      window.removeEventListener('appointments:refresh', refreshAgenda);
    };
  }, [refreshCount, weekStart]);

  return {
    appointments,
    slots,
    isLoading: loadedWeekStart !== weekStart,
    isOutdated,
    refresh: () => setRefreshCount((currentCount) => currentCount + 1),
  };
}
