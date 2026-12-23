import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Heading, Section, Text } from 'react-email';

import type { AppointmentEmailData } from '@/features/appointments/types';
import { formatMoney } from '@/lib/money';

import { EmailLayout } from './email-layout';

const formatAppointmentTime = (date: string, hour: number, locale: Locale) => {
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00.000Z`));

  return `${formattedDate}, ${hour.toString().padStart(2, '0')}:00`;
};

export async function getAppointmentEmailSubject({
  audience,
  kind,
  counterpartyName,
  locale,
}: Pick<
  AppointmentEmailData,
  'audience' | 'kind' | 'counterpartyName' | 'locale'
>): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'AppointmentEmail' });

  return t(`${audience}.${kind}.subject`, { person: counterpartyName });
}

export async function AppointmentEmail({
  audience,
  kind,
  recipientName,
  counterpartyName,
  appointmentDate,
  hour,
  previousAppointmentDate,
  previousHour,
  priceCents,
  locale,
}: Readonly<AppointmentEmailData>) {
  const t = await getTranslations({ locale, namespace: 'AppointmentEmail' });
  const person = counterpartyName;

  return (
    <EmailLayout
      locale={locale}
      preview={t(`${audience}.${kind}.message`, { person })}
    >
      <Heading className="text-center text-gray-800">
        {t(`${audience}.${kind}.subject`, { person })}
      </Heading>
      <Text className="text-base text-gray-600">
        {t('greeting', { name: recipientName })}
      </Text>
      <Text className="text-base text-gray-600">
        {t(`${audience}.${kind}.message`, { person })}
      </Text>
      <Section className="my-6 rounded-lg bg-gray-100 p-6">
        <Text className="m-0 text-base text-gray-800">
          <strong>{t(`${audience}.counterparty`)}</strong> {person}
        </Text>
        <Text className="m-0 text-base text-gray-800">
          <strong>{t('schedule')}</strong>{' '}
          {formatAppointmentTime(appointmentDate, hour, locale)}
        </Text>
        {previousAppointmentDate && previousHour !== null && (
          <Text className="m-0 text-base text-gray-600">
            <strong>{t('previousSchedule')}</strong>{' '}
            {formatAppointmentTime(
              previousAppointmentDate,
              previousHour,
              locale,
            )}
          </Text>
        )}
        <Text className="m-0 text-sm text-gray-600">{t('timeZone')}</Text>
      </Section>
      {audience === 'customer' && kind !== 'cancelled' && (
        <Text className="text-base text-gray-600">
          {t('cashPayment', { price: formatMoney(priceCents, locale) })}
        </Text>
      )}
      {(audience === 'therapist' || kind !== 'cancelled') && (
        <Text className="text-base text-gray-600">
          {t(`${audience}.manage`)}
        </Text>
      )}
    </EmailLayout>
  );
}
