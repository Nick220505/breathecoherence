import { Banknote, CalendarDays, Clock } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';

import { buttonVariants } from '@/components/ui/button';
import {
  APPOINTMENT_PRICE_CENTS,
  WORKING_HOURS,
} from '@/features/appointments/constants';
import { formatHour } from '@/features/appointments/dates';
import { Link } from '@/i18n/navigation';
import { formatMoney } from '@/lib/money';

export async function AppointmentsSection() {
  const locale = await getLocale();
  const t = await getTranslations('AppointmentsSection');

  const facts = [
    { id: 'length', Icon: Clock, text: t('length') },
    {
      id: 'schedule',
      Icon: CalendarDays,
      text: t('schedule', {
        opening: formatHour(WORKING_HOURS[0]),
        closing: formatHour(WORKING_HOURS[WORKING_HOURS.length - 1] + 1),
      }),
    },
    {
      id: 'price',
      Icon: Banknote,
      text: t('price', { price: formatMoney(APPOINTMENT_PRICE_CENTS, locale) }),
    },
  ];

  return (
    <section className="page-container grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr] lg:gap-20">
      <div className="space-y-6">
        <h2 className="text-4xl leading-tight font-medium sm:text-5xl">
          {t('title')}
        </h2>
        <p className="text-muted-foreground max-w-prose text-lg leading-relaxed text-pretty">
          {t('description')}
        </p>
        <Link
          href="/therapeutic-appointments"
          className={buttonVariants({ size: 'lg' })}
        >
          {t('cta')}
        </Link>
      </div>
      <ul className="divide-y self-center border-y">
        {facts.map(({ id, Icon, text }) => (
          <li key={id} className="flex items-center gap-4 py-5 text-lg">
            <Icon className="text-brand size-6 shrink-0" />
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
