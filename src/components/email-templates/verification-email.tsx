import { Heading, Section, Text } from 'react-email';

import type { VerificationCodePurpose } from '@/features/auth/types';

import { EmailLayout } from './email-layout';

interface VerificationEmailProps {
  verificationCode: string;
  companyName: string;
  purpose: VerificationCodePurpose;
}

export function VerificationEmail({
  verificationCode,
  companyName,
  purpose,
}: Readonly<VerificationEmailProps>) {
  const content = {
    'sign-in': {
      heading: `Sign in to ${companyName}`,
      instructions: 'Use the following code to sign in to your account:',
    },
    'email-verification': {
      heading: `Welcome to ${companyName}`,
      instructions:
        'Thank you for registering. Please use the following code to verify your email address:',
    },
    'forget-password': {
      heading: 'Reset your password',
      instructions: 'Use the following code to reset your password:',
    },
    'change-email': {
      heading: 'Confirm your new email address',
      instructions:
        'Use the following code to confirm this as the new email address for your account:',
    },
  }[purpose];

  return (
    <EmailLayout preview={content.instructions}>
      <Heading className="text-center text-gray-800">{content.heading}</Heading>
      <Text className="text-base text-gray-600">{content.instructions}</Text>
      <Section className="my-6 rounded-lg bg-gray-100 p-6 text-center">
        <Heading as="h2" className="m-0 text-3xl tracking-[4px] text-gray-800">
          {verificationCode}
        </Heading>
      </Section>
      <Text className="text-base text-gray-600">
        This code will expire in 30 minutes.
      </Text>
      <Text className="text-sm text-gray-600">
        If you did not request this code, please ignore this email.
      </Text>
    </EmailLayout>
  );
}
