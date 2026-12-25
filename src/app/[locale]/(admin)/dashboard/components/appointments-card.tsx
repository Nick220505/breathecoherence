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
      <div className="bg-brand-100 dark:bg-brand-900/20 flex h-12 w-12 shrink-0 items-center justify-center rounded-full">
        <CalendarDays className="text-brand-600 dark:text-brand-400 h-6 w-6" />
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
