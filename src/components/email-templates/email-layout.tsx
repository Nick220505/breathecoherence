import type { Locale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  pixelBasedPreset,
  Preview,
  Section,
  Tailwind,
  Text,
} from 'react-email';
import colors from 'tailwindcss/colors';

import { COMPANY_NAME } from '@/features/auth/constants';

interface EmailLayoutProps {
  children: React.ReactNode;
  locale: Locale;
  preview: string;
}

export async function EmailLayout({
  children,
  locale,
  preview,
}: Readonly<EmailLayoutProps>) {
  const t = await getTranslations({ locale, namespace: 'EmailLayout' });

  return (
    <Html lang={locale}>
      <Tailwind
        config={{
          presets: [pixelBasedPreset],
          theme: { extend: { colors: { brand: colors.purple } } },
        }}
      >
        <Head />
        <Body lang={locale} className="font-sans">
          <Preview>{preview}</Preview>
          <Container className="mx-auto max-w-[600px]">
            <Section className="mb-6 text-center">
              <Img
                src="https://www.breathecoherence.com/images/BC-logo-transp-120.png"
                alt={COMPANY_NAME}
                width="120"
                height="120"
                className="mx-auto h-auto max-w-full"
              />
            </Section>
            {children}
            <Hr className="mt-6 border-gray-200" />
            <Text className="pt-6 text-center text-xs text-gray-400">
              © {new Date().getFullYear()} {COMPANY_NAME}. {t('rights')}
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
