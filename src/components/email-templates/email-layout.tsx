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

import { COMPANY_NAME } from '@/features/auth/constants';

interface EmailLayoutProps {
  children: React.ReactNode;
  preview: string;
}

export function EmailLayout({ children, preview }: Readonly<EmailLayoutProps>) {
  return (
    <Html lang="en">
      <Tailwind config={{ presets: [pixelBasedPreset] }}>
        <Head />
        <Body className="font-sans">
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
              © {new Date().getFullYear()} {COMPANY_NAME}. All rights reserved.
            </Text>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
