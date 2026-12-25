import { useState } from 'react';
import { useLocale } from 'next-intl';

import type { ManageAppointmentResult } from '@/features/appointments/types';
import type { CustomerAppointmentChange } from '@/features/appointments/validators';
import type { ErrorResponse } from '@/lib/types';

type AppointmentChangeOutcome =
  ManageAppointmentResult | { action: 'SLOT_UNAVAILABLE' | 'FAILED' };

export function useAppointmentChange(appointmentId: string) {
  const locale = useLocale();
  const [isSaving, setIsSaving] = useState(false);

  const changeAppointment = async (
    change: CustomerAppointmentChange,
  ): Promise<AppointmentChangeOutcome> => {
    setIsSaving(true);
    try {
      const response = await fetch(
        `/api/therapeutic-appointments/bookings/${appointmentId}?locale=${locale}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(change),
        },
      );

      if (!response.ok) {
        const errorResponse: ErrorResponse = await response.json();
        return {
          action:
            errorResponse.errorCode === 'AppointmentSlotUnavailableError'
              ? 'SLOT_UNAVAILABLE'
              : 'FAILED',
        };
      }

      const result: ManageAppointmentResult = await response.json();
      window.dispatchEvent(new Event('notifications:refresh'));
      return result;
    } catch (error) {
      console.error('Error updating customer appointment:', error);
      return { action: 'FAILED' };
    } finally {
      setIsSaving(false);
    }
  };

  return { isSaving, changeAppointment };
}
