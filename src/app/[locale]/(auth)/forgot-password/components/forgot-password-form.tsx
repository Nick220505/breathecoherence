'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  forgotPasswordSchema,
  type ForgotPassword,
} from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

export function ForgotPasswordForm() {
  const t = useTranslations('ForgotPasswordForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<ForgotPassword>({
    resolver: zodResolver(forgotPasswordSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
      },
    }),
    defaultValues: { email: '' },
  });

  const handleSubmit = ({ email }: ForgotPassword) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.requestPasswordReset({
          email,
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

        router.push({ pathname: '/reset-password', query: { email } });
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
      <TextField
        control={form.control}
        name="email"
        label={t('email')}
        autoComplete="email"
        type="email"
        disabled={isPending}
      />

      <FormError message={form.formState.errors.root?.message} />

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

      <div className="text-muted-foreground text-sm">
        <span>{t('rememberPassword')}</span>{' '}
        <Link
          href="/login"
          className="text-brand rounded-sm font-medium underline-offset-4 hover:underline"
        >
          {t('login')}
        </Link>
      </div>
    </form>
  );
}
