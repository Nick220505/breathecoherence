'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { loginSchema, type Login } from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { PasskeySignIn } from './passkey-sign-in';
import { TwoStepCodeForm } from './two-step-code-form';

export function LoginForm() {
  const t = useTranslations('LoginForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isCodeRequired, setIsCodeRequired] = useState(false);

  const form = useForm<Login>({
    resolver: zodResolver(loginSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (path === 'password' && issue.code === 'too_small') {
          return t('validation.passwordRequired');
        }
      },
    }),
    defaultValues: { email: '', password: '' },
  });

  const handleSubmit = (values: Login) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { data, error } = await authClient.signIn.email(values);

        if (error?.code === 'EMAIL_NOT_VERIFIED') {
          router.push({ pathname: '/verify', query: { email: values.email } });
          return;
        }

        if (error) {
          form.setError('root', {
            message:
              error.code && t.has(`errors.${error.code}`)
                ? t(`errors.${error.code}`)
                : t('error'),
          });
          return;
        }

        if (data && 'twoFactorRedirect' in data) {
          setIsCodeRequired(true);
          return;
        }

        router.push('/');
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  if (isCodeRequired)
    return <TwoStepCodeForm onCancel={() => setIsCodeRequired(false)} />;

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

      <TextField
        control={form.control}
        name="password"
        label={t('password')}
        type="password"
        autoComplete="current-password"
        disabled={isPending}
      />
      <div className="mt-2 text-right text-sm">
        <Link
          href="/forgot-password"
          className="text-brand rounded-sm font-medium underline-offset-4 hover:underline"
        >
          {t('forgotPassword')}
        </Link>
      </div>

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

      <PasskeySignIn />

      <div className="text-muted-foreground text-sm">
        <span>{t('noAccount')}</span>{' '}
        <Link
          href="/register"
          className="text-brand rounded-sm font-medium underline-offset-4 hover:underline"
        >
          {t('register')}
        </Link>
      </div>
    </form>
  );
}
