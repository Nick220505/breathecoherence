import { CalendarDays } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { appointmentService } from '@/features/appointments/service';

export async function AppointmentsCard() {
  const t = await getTranslations('AppointmentsCard');
  const { upcoming, currentMonth } = await appointmentService.getBookedCounts();
  const indicators = [
    { label: t('upcoming'), count: upcoming },
    { label: t('currentMonth'), count: currentMonth },
  ];

  return (
    <div className="bg-card col-span-2 flex items-center justify-center gap-6 rounded-lg border p-6 shadow-sm transition-all hover:shadow-md max-[475px]:flex-col max-[475px]:gap-3">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-purple-100 dark:bg-purple-900/20">
        <CalendarDays className="h-6 w-6 text-purple-600 dark:text-purple-400" />
      </div>
      <dl className="grid grid-cols-2 gap-6">
        {indicators.map(({ label, count }) => (
          <div key={label} className="flex flex-col-reverse text-center">
            <dt className="text-muted-foreground text-sm font-medium">
              {label}
            </dt>
            <dd className="text-3xl font-bold">{count}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
