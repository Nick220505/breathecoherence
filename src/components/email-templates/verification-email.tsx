import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Heading, Section, Text } from 'react-email';

import { VERIFICATION_CODE_EXPIRY_SECONDS } from '@/features/auth/constants';
import type { VerificationCodePurpose } from '@/features/auth/types';

import { EmailLayout } from './email-layout';

interface VerificationEmailProps {
  verificationCode: string;
  companyName: string;
  purpose: VerificationCodePurpose;
  locale: Locale;
}

export async function getVerificationEmailSubject(
  purpose: VerificationCodePurpose,
  locale: Locale,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: 'VerificationEmail' });

  return t(`${purpose}.subject`);
}

export async function VerificationEmail({
  verificationCode,
  companyName,
  purpose,
  locale,
}: Readonly<VerificationEmailProps>) {
  const t = await getTranslations({ locale, namespace: 'VerificationEmail' });

  return (
    <EmailLayout locale={locale} preview={t(`${purpose}.instructions`)}>
      <Heading className="text-center text-gray-800">
        {t(`${purpose}.heading`, { companyName })}
      </Heading>
      <Text className="text-base text-gray-600">
        {t(`${purpose}.instructions`)}
      </Text>
      <Section className="my-6 rounded-lg bg-gray-100 p-6 text-center">
        <Heading as="h2" className="m-0 text-3xl tracking-[4px] text-gray-800">
          {verificationCode}
        </Heading>
      </Section>
      <Text className="text-base text-gray-600">
        {t('expiration', { minutes: VERIFICATION_CODE_EXPIRY_SECONDS / 60 })}
      </Text>
      <Text className="text-sm text-gray-600">{t('ignore')}</Text>
    </EmailLayout>
  );
}
