'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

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
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof ConfirmEmailChange>> = {
  INVALID_OTP: 'code',
  OTP_EXPIRED: 'code',
  TOO_MANY_ATTEMPTS: 'code',
};

interface ConfirmEmailChangeFormProps {
  newEmail: string;
  onFinish: () => void;
}

export function ConfirmEmailChangeForm({
  newEmail,
  onFinish,
}: Readonly<ConfirmEmailChangeFormProps>) {
  const t = useTranslations('ConfirmEmailChangeForm');
  const router = useRouter();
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
        const { error } = await authClient.emailOtp.changeEmail({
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

        toast.success(t('success'));
        onFinish();
        router.refresh();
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
            <FieldLabel htmlFor="email-change-code">{t('code')}</FieldLabel>
            <FieldDescription id="email-change-code-hint">
              {t('description', { newEmail })}
            </FieldDescription>
            <CodeInput
              {...field}
              id="email-change-code"
              disabled={isPending}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid
                  ? 'email-change-code-hint email-change-code-error'
                  : 'email-change-code-hint'
              }
            />
            <FieldError
              id="email-change-code-error"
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
          onClick={onFinish}
        >
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
