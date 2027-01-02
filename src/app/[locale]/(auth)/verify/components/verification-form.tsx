'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Field, FieldError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { verifySchema, type Verify } from '@/features/auth/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { AuthCard } from '../../components/auth-card';

const ERROR_FIELDS: Partial<Record<string, keyof Verify>> = {
  INVALID_OTP: 'code',
  OTP_EXPIRED: 'code',
  TOO_MANY_ATTEMPTS: 'code',
};

interface VerificationFormProps {
  email: string;
}

export function VerificationForm({ email }: Readonly<VerificationFormProps>) {
  const t = useTranslations('VerificationForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<Verify>({
    resolver: zodResolver(verifySchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (
          path === 'code' &&
          (issue.code === 'too_small' ||
            issue.code === 'too_big' ||
            issue.code === 'invalid_format')
        ) {
          return t('validation.codeLength');
        }
      },
    }),
    defaultValues: { email, code: '' },
  });

  const handleSubmit = ({ email: verifiedEmail, code }: Verify) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { data, error } = await authClient.emailOtp.verifyEmail({
          email: verifiedEmail,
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

        if (!data.token) {
          toast.info(t('alreadyConfirmed'));
          router.push('/login');
          return;
        }

        router.push('/');
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  const handleResend = () => {
    form.clearErrors();
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.sendVerificationOtp({
          email,
          type: 'email-verification',
        });

        if (error) {
          toast.error(
            error.code && t.has(`errors.${error.code}`)
              ? t(`errors.${error.code}`)
              : t('resendError'),
          );
          return;
        }

        form.resetField('code');
        toast.success(t('resendSuccess'));
      } catch {
        toast.error(t('resendError'));
      }
    });
  };

  return (
    <AuthCard
      title={t('title')}
      description={
        <>
          {t('description')}{' '}
          <span className="text-foreground font-medium wrap-anywhere">
            {email}
          </span>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <input type="hidden" {...form.register('email')} />
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <CodeInput
                {...field}
                aria-label={t('code')}
                onChange={(code) => {
                  form.clearErrors('root');
                  field.onChange(code);
                }}
                disabled={isPending}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? 'verification-code-error' : undefined
                }
              />
              <FieldError
                id="verification-code-error"
                errors={[fieldState.error]}
              />
              <FormError message={form.formState.errors.root?.message} />
            </Field>
          )}
        />
        <Button type="submit" disabled={isPending} size="lg" className="w-full">
          {isPending ? (
            <>
              <Spinner />
              {t('loading')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
        <p className="text-muted-foreground text-sm">
          {t('noCode')}{' '}
          <Button
            type="button"
            variant="link"
            disabled={isPending}
            onClick={handleResend}
            className="h-auto p-0"
          >
            {t('resend')}
          </Button>
        </p>
        <p className="text-muted-foreground text-sm">{t('existingAccount')}</p>
      </form>
    </AuthCard>
  );
}
