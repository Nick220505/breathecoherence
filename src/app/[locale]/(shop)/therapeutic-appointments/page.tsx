import { getTranslations } from 'next-intl/server';

import { getCurrentWeekStart } from '@/features/appointments/dates';
import { appointmentService } from '@/features/appointments/service';
import type { TherapistAppointmentDetails } from '@/features/appointments/types';
import { authService } from '@/features/auth/service';

import { TherapistSchedule } from './components/therapist-schedule';

export default async function TherapeuticAppointmentsPage() {
  const session = await authService.getSession();
  const t = await getTranslations('TherapeuticAppointmentsPage');
  const weekStart = getCurrentWeekStart();
  const therapistAppointmentsPromise: Promise<TherapistAppointmentDetails[]> =
    session?.user.role === 'THERAPIST'
      ? appointmentService.getTherapistAppointmentsForWeek(
          session.user.id,
          weekStart,
        )
      : Promise.resolve([]);
  const [schedules, bookedSlots, therapistAppointments] = await Promise.all([
    appointmentService.getPublicSchedules(),
    appointmentService.getBookedSlotsForWeek(weekStart),
    therapistAppointmentsPromise,
  ]);

  return (
    <main className="container mx-auto space-y-8 px-4 py-12">
      <div>
        <h1 className="text-3xl font-bold">{t('title')}</h1>
        <p className="text-muted-foreground mt-2">{t('description')}</p>
      </div>
      {schedules.map((schedule) => (
        <section key={schedule.therapistId} className="space-y-4">
          <h2 className="text-xl font-semibold">{schedule.therapistName}</h2>
          <TherapistSchedule
            therapistId={schedule.therapistId}
            therapistName={schedule.therapistName}
            initialSchedule={schedule.slots}
            isEditable={
              session?.user.role === 'THERAPIST' &&
              session.user.id === schedule.therapistId
            }
            isBookable={session?.user.role === 'USER'}
            customerName={
              session?.user.role === 'USER' ? session.user.name : null
            }
            customerEmail={
              session?.user.role === 'USER' ? session.user.email : null
            }
            initialWeekStart={weekStart}
            initialBookedSlots={bookedSlots}
            initialTherapistAppointments={
              session?.user.role === 'THERAPIST' &&
              session.user.id === schedule.therapistId
                ? therapistAppointments
                : []
            }
          />
        </section>
      ))}
    </main>
  );
}
