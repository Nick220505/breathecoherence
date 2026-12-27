import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Heading, Text } from 'react-email';

import { EmailLayout } from './email-layout';

interface EmailChangedEmailProps {
  companyName: string;
  name: string;
  locale: Locale;
}

export async function getEmailChangedEmailSubject(
  companyName: string,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'EmailChangedEmail' });

  return t('subject', { companyName });
}

export async function EmailChangedEmail({
  companyName,
  name,
  locale,
}: Readonly<EmailChangedEmailProps>) {
  const t = await getTranslations({ locale, namespace: 'EmailChangedEmail' });

  return (
    <EmailLayout locale={locale} preview={t('subject', { companyName })}>
      <Heading className="text-center text-gray-800">
        {t('heading', { name })}
      </Heading>
      <Text className="text-base text-gray-600">
        {t('explanation', { companyName })}
      </Text>
      <Text className="text-sm text-gray-600">{t('notRequested')}</Text>
    </EmailLayout>
  );
}
