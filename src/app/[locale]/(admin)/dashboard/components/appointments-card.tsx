import { CalendarClock, CalendarDays } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { appointmentService } from '@/features/appointments/service';

import { StatCard } from './stat-card';

export async function AppointmentsCard() {
  const t = await getTranslations('AppointmentsCard');
  const { upcoming, currentMonth } = await appointmentService.getBookedCounts();

  return (
    <>
      <StatCard label={t('upcoming')} value={upcoming} icon={CalendarClock} />
      <StatCard
        label={t('currentMonth')}
        value={currentMonth}
        icon={CalendarDays}
      />
    </>
  );
}
