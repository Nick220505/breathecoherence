'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Lock, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import {
  resetPasswordSchema,
  type ResetPassword,
} from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof ResetPassword>> = {
  INVALID_OTP: 'code',
  OTP_EXPIRED: 'code',
  TOO_MANY_ATTEMPTS: 'code',
  PASSWORD_TOO_SHORT: 'password',
  PASSWORD_TOO_LONG: 'password',
  PASSWORD_COMPROMISED: 'password',
};

interface ResetPasswordFormProps {
  email: string;
}

export function ResetPasswordForm({ email }: Readonly<ResetPasswordFormProps>) {
  const t = useTranslations('ResetPasswordForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<ResetPassword>({
    resolver: zodResolver(resetPasswordSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'code') {
          return t('validation.codeLength');
        }
        if (path === 'password' && issue.code === 'too_small') {
          return t('validation.passwordMinLength');
        }
        if (path === 'confirmPassword' && issue.code === 'too_small') {
          return t('validation.confirmPasswordMinLength');
        }
        if (path === 'confirmPassword' && issue.code === 'custom') {
          return t('validation.passwordsDontMatch');
        }
      },
    }),
    defaultValues: { email, code: '', password: '', confirmPassword: '' },
  });

  const handleSubmit = ({ code, password }: ResetPassword) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.resetPassword({
          email,
          otp: code,
          password,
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
        router.push('/login');
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <form
      onSubmit={form.handleSubmit(handleSubmit)}
      onChange={() => form.clearErrors('root')}
      className="space-y-6"
    >
      <p className="text-muted-foreground text-center text-sm">
        {t('codeSentTo')}{' '}
        <span className="text-foreground font-bold">{email}</span>
      </p>

      <input type="hidden" {...form.register('email')} />

      <Controller
        control={form.control}
        name="code"
        render={({ field, fieldState }) => (
          <Field
            data-invalid={fieldState.invalid}
            className="items-center [&>*]:w-auto"
          >
            <FieldLabel htmlFor="reset-code">
              <KeyRound className="size-4" />
              {t('code')}
            </FieldLabel>
            <CodeInput
              {...field}
              id="reset-code"
              disabled={isPending}
              aria-invalid={fieldState.invalid}
              aria-describedby={
                fieldState.invalid ? 'reset-code-error' : undefined
              }
            />
            <FieldError id="reset-code-error" errors={[fieldState.error]} />
          </Field>
        )}
      />

      <TextField
        control={form.control}
        name="password"
        deps={['confirmPassword']}
        label={t('password')}
        icon={Lock}
        type="password"
        autoComplete="new-password"
        placeholder={t('placeholder.password')}
        disabled={isPending}
      />

      <TextField
        control={form.control}
        name="confirmPassword"
        label={t('confirmPassword')}
        type="password"
        autoComplete="new-password"
        icon={Shield}
        placeholder={t('placeholder.confirmPassword')}
        disabled={isPending}
      />

      <FormError message={form.formState.errors.root?.message} />

      <Button
        variant="brand"
        type="submit"
        disabled={isPending}
        className="w-full transform shadow-lg transition-all duration-300 hover:scale-[1.02] hover:shadow-xl"
      >
        {isPending ? (
          <>
            <Spinner />
            {t('loading')}
          </>
        ) : (
          t('submit')
        )}
      </Button>

      <div className="text-muted-foreground text-center text-sm">
        <Link
          href="/forgot-password"
          className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors"
        >
          {t('requestNewCode')}
        </Link>
      </div>
    </form>
  );
}
