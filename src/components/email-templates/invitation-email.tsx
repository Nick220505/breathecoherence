import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Button, Heading, Section, Text } from 'react-email';

import { EmailLayout } from './email-layout';

interface InvitationEmailProps {
  companyName: string;
  name: string;
  createPasswordUrl: string;
  locale: Locale;
}

export async function getInvitationEmailSubject(
  companyName: string,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'InvitationEmail' });

  return t('subject', { companyName });
}

export async function InvitationEmail({
  companyName,
  name,
  createPasswordUrl,
  locale,
}: Readonly<InvitationEmailProps>) {
  const t = await getTranslations({ locale, namespace: 'InvitationEmail' });

  return (
    <EmailLayout locale={locale} preview={t('subject', { companyName })}>
      <Heading className="text-center text-gray-800">
        {t('heading', { name })}
      </Heading>
      <Text className="text-base text-gray-600">
        {t('instructions', { companyName })}
      </Text>
      <Section className="my-6 text-center">
        <Button
          href={createPasswordUrl}
          className="bg-brand-600 rounded-lg px-6 py-3 text-base font-medium text-white"
        >
          {t('createPassword')}
        </Button>
      </Section>
      <Text className="text-sm text-gray-600">{t('ignore')}</Text>
    </EmailLayout>
  );
}
