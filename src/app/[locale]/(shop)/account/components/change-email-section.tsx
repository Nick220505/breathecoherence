'use client';

import { useState } from 'react';

import { ChangeEmailForm } from './change-email-form';
import { ConfirmCurrentEmailForm } from './confirm-current-email-form';
import { ConfirmEmailChangeForm } from './confirm-email-change-form';

interface ChangeEmailSectionProps {
  email: string;
}

interface EmailChange {
  newEmail: string;
  isCurrentEmailConfirmed: boolean;
}

export function ChangeEmailSection({
  email,
}: Readonly<ChangeEmailSectionProps>) {
  const [change, setChange] = useState<EmailChange | null>(null);

  if (!change) {
    return (
      <ChangeEmailForm
        key={email}
        email={email}
        onCodeSent={(newEmail) =>
          setChange({ newEmail, isCurrentEmailConfirmed: false })
        }
      />
    );
  }

  if (!change.isCurrentEmailConfirmed) {
    return (
      <ConfirmCurrentEmailForm
        email={email}
        newEmail={change.newEmail}
        onConfirm={() =>
          setChange({ ...change, isCurrentEmailConfirmed: true })
        }
        onCancel={() => setChange(null)}
      />
    );
  }

  return (
    <ConfirmEmailChangeForm
      newEmail={change.newEmail}
      onFinish={() => setChange(null)}
    />
  );
}
