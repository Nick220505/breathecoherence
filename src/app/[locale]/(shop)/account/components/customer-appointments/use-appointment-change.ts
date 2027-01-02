import { useTransition } from 'react';
import { useLocale } from 'next-intl';

import type { ManageAppointmentResult } from '@/features/appointments/types';
import type { CustomerAppointmentChange } from '@/features/appointments/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

type AppointmentChangeOutcome =
  | ManageAppointmentResult['action']
  | 'SLOT_UNAVAILABLE'
  | 'TOO_MANY_REQUESTS'
  | 'FAILED';

const requestAppointmentChange = async (
  appointmentId: string,
  locale: string,
  change: CustomerAppointmentChange,
): Promise<AppointmentChangeOutcome> => {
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
      if (response.status === 429) return 'TOO_MANY_REQUESTS';

      const { errorCode }: ErrorResponse = await response.json();
      return errorCode === 'AppointmentSlotUnavailableError'
        ? 'SLOT_UNAVAILABLE'
        : 'FAILED';
    }

    const { action }: ManageAppointmentResult = await response.json();
    window.dispatchEvent(new Event('notifications:refresh'));
    return action;
  } catch (error) {
    console.error('Error updating customer appointment:', error);
    return 'FAILED';
  }
};

export function useAppointmentChange(
  appointmentId: string,
  onSaved: () => void,
) {
  const locale = useLocale();
  const router = useRouter();
  const [isSaving, startSaving] = useTransition();

  const changeAppointment = (
    change: CustomerAppointmentChange,
    showOutcome: (outcome: AppointmentChangeOutcome) => void,
  ) => {
    startSaving(async () => {
      const outcome = await requestAppointmentChange(
        appointmentId,
        locale,
        change,
      );
      showOutcome(outcome);
      if (outcome !== 'CANCELLED' && outcome !== 'RESCHEDULED') return;

      startSaving(() => {
        onSaved();
        router.refresh();
      });
    });
  };

  return { isSaving, changeAppointment };
}
