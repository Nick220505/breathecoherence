'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import {
  confirmEmailChangeSchema,
  type ConfirmEmailChange,
} from '@/features/auth/validators';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof ConfirmEmailChange>> = {
  INVALID_OTP: 'code',
  OTP_EXPIRED: 'code',
  TOO_MANY_ATTEMPTS: 'code',
};

interface ConfirmCurrentEmailFormProps {
  email: string;
  newEmail: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmCurrentEmailForm({
  email,
  newEmail,
  onConfirm,
  onCancel,
}: Readonly<ConfirmCurrentEmailFormProps>) {
  const t = useTranslations('ConfirmCurrentEmailForm');
  const [isPending, startTransition] = useTransition();

  const form = useForm<ConfirmEmailChange>({
    resolver: zodResolver(confirmEmailChangeSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'code') {
          return t('validation.codeLength');
        }
      },
    }),
    defaultValues: { newEmail, code: '' },
  });

  const handleSubmit = ({ code }: ConfirmEmailChange) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.requestEmailChange({
          newEmail,
          otp: code,
        });

        if (error) {
          const field = ERROR_FIELDS[error.code ?? ''] ?? 'root';
          form.setError(field, {
            message:
              error.code && t.has(`errors.${error.code}`)
                ? t(`errors.${error.code}`)
                : t('error'),
          });
          return;
        }

        onConfirm();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
      <input type="hidden" {...form.register('newEmail')} />
      <Controller
        control={form.control}
        name="code"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="current-email-code">{t('code')}</FieldLabel>
            <FieldDescription id="current-email-code-hint">
              {t('description', { email })}
            </FieldDescription>
            <CodeInput
              {...field}
              id="current-email-code"
              disabled={isPending}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid
                  ? 'current-email-code-hint current-email-code-error'
                  : 'current-email-code-hint'
              }
            />
            <FieldError
              id="current-email-code-error"
              errors={[fieldState.error]}
            />
          </Field>
        )}
      />

      <FormError message={form.formState.errors.root?.message} />

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Spinner />
              {t('confirming')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={onCancel}
        >
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
