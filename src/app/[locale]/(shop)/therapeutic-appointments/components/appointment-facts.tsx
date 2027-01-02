import { Banknote, Clock, Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { APPOINTMENT_PRICE_CENTS } from '@/features/appointments/constants';
import { formatMoney } from '@/lib/money';

export function AppointmentFacts() {
  const t = useTranslations('AppointmentFacts');
  const locale = useLocale();
  const facts = [
    { Icon: Clock, text: t('length') },
    {
      Icon: Banknote,
      text: t('price', { price: formatMoney(APPOINTMENT_PRICE_CENTS, locale) }),
    },
    { Icon: Globe, text: t('timeZone') },
  ];

  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {facts.map(({ Icon, text }) => (
        <li key={text} className="flex items-center gap-2">
          <Icon className="text-brand size-4" />
          {text}
        </li>
      ))}
    </ul>
  );
}
