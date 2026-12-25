'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AtSign } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  changeEmailSchema,
  type ChangeEmail,
} from '@/features/auth/validators';
import { authClient } from '@/lib/auth-client';

interface ChangeEmailFormProps {
  email: string;
  onCodeSent: (newEmail: string) => void;
}

export function ChangeEmailForm({
  email,
  onCodeSent,
}: Readonly<ChangeEmailFormProps>) {
  const t = useTranslations('ChangeEmailForm');
  const [isPending, startTransition] = useTransition();

  const form = useForm<ChangeEmail>({
    resolver: zodResolver(changeEmailSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'newEmail' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
      },
    }),
    defaultValues: { newEmail: email },
  });

  const handleSubmit = ({ newEmail }: ChangeEmail) => {
    form.clearErrors('root');

    if (newEmail.toLowerCase() === email.toLowerCase()) {
      form.setError('newEmail', { message: t('validation.sameEmail') });
      return;
    }

    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.requestEmailChange({
          newEmail,
        });

        if (error) {
          form.setError('root', {
            message:
              error.code && t.has(`errors.${error.code}`)
                ? t(`errors.${error.code}`)
                : t('error'),
          });
          return;
        }

        onCodeSent(newEmail);
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
      <TextField
        control={form.control}
        name="newEmail"
        label={t('email')}
        icon={AtSign}
        type="email"
        autoComplete="email"
        disabled={isPending}
        description={t('description')}
      />

      <FormError message={form.formState.errors.root?.message} />

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? (
          <>
            <Spinner />
            {t('sending')}
          </>
        ) : (
          t('submit')
        )}
      </Button>
    </form>
  );
}
