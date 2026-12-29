import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Button, Heading, Section, Text } from 'react-email';

import type { SecurityChange } from '@/features/auth/types';

import { EmailLayout } from './email-layout';

interface SecurityNoticeEmailProps {
  companyName: string;
  name: string;
  change: SecurityChange;
  resetPasswordUrl: string;
  locale: Locale;
}

export async function getSecurityNoticeEmailSubject(
  change: SecurityChange,
  companyName: string,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'SecurityNoticeEmail' });

  return t(`changes.${change}.subject`, { companyName });
}

export async function SecurityNoticeEmail({
  companyName,
  name,
  change,
  resetPasswordUrl,
  locale,
}: Readonly<SecurityNoticeEmailProps>) {
  const t = await getTranslations({ locale, namespace: 'SecurityNoticeEmail' });

  return (
    <EmailLayout
      locale={locale}
      preview={t(`changes.${change}.subject`, { companyName })}
    >
      <Heading className="text-center text-gray-800">
        {t('heading', { name })}
      </Heading>
      <Text className="text-base text-gray-600">
        {t(`changes.${change}.explanation`, { companyName })}
      </Text>
      <Text className="text-base text-gray-600">{t('notYou')}</Text>
      <Section className="my-6 text-center">
        <Button
          href={resetPasswordUrl}
          className="bg-brand-600 rounded-lg px-6 py-3 text-base font-medium text-white"
        >
          {t('resetPassword')}
        </Button>
      </Section>
      <Text className="text-sm text-gray-600">{t('ignore')}</Text>
    </EmailLayout>
  );
}
