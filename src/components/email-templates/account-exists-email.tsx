import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Button, Heading, Link, Section, Text } from 'react-email';

import { EmailLayout } from './email-layout';

interface AccountExistsEmailProps {
  companyName: string;
  loginUrl: string;
  resetPasswordUrl: string;
  locale: Locale;
}

export async function getAccountExistsEmailSubject(
  companyName: string,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'AccountExistsEmail' });

  return t('subject', { companyName });
}

export async function AccountExistsEmail({
  companyName,
  loginUrl,
  resetPasswordUrl,
  locale,
}: Readonly<AccountExistsEmailProps>) {
  const t = await getTranslations({ locale, namespace: 'AccountExistsEmail' });

  return (
    <EmailLayout locale={locale} preview={t('subject', { companyName })}>
      <Heading className="text-center text-gray-800">{t('heading')}</Heading>
      <Text className="text-base text-gray-600">
        {t('instructions', { companyName })}
      </Text>
      <Section className="my-6 text-center">
        <Button
          href={loginUrl}
          className="rounded-lg bg-purple-600 px-6 py-3 text-base font-medium text-white"
        >
          {t('login')}
        </Button>
      </Section>
      <Text className="text-base text-gray-600">
        {t('forgotPassword')}{' '}
        <Link href={resetPasswordUrl} className="text-purple-600">
          {t('resetPassword')}
        </Link>
      </Text>
      <Text className="text-sm text-gray-600">{t('ignore')}</Text>
    </EmailLayout>
  );
}
