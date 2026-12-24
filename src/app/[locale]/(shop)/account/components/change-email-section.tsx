'use client';

import { useState } from 'react';

import { ChangeEmailForm } from './change-email-form';
import { ConfirmEmailChangeForm } from './confirm-email-change-form';

interface ChangeEmailSectionProps {
  email: string;
}

export function ChangeEmailSection({
  email,
}: Readonly<ChangeEmailSectionProps>) {
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  if (pendingEmail) {
    return (
      <ConfirmEmailChangeForm
        newEmail={pendingEmail}
        onFinish={() => setPendingEmail(null)}
      />
    );
  }

  return (
    <ChangeEmailForm key={email} email={email} onCodeSent={setPendingEmail} />
  );
}
