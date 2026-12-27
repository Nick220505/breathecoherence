'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { MAX_NAME_LENGTH } from '@/features/auth/constants';
import { registerSchema, type Register } from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof Register>> = {
  INVALID_EMAIL: 'email',
  PASSWORD_TOO_SHORT: 'password',
  PASSWORD_TOO_LONG: 'password',
  PASSWORD_COMPROMISED: 'password',
};

export function RegisterForm() {
  const t = useTranslations('RegisterForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<Register>({
    resolver: zodResolver(registerSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (path === 'password' && issue.code === 'too_small') {
          return t('validation.passwordMinLength');
        }
        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameRequired');
        }
        if (path === 'confirmPassword' && issue.code === 'too_small') {
          return t('validation.confirmPasswordMinLength');
        }
        if (path === 'confirmPassword' && issue.code === 'custom') {
          return t('validation.passwordsDontMatch');
        }
      },
    }),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  });

  const handleSubmit = ({ name, email, password }: Register) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.signUp.email({
          name,
          email,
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

        router.push({ pathname: '/verify', query: { email } });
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
        name="name"
        maxLength={MAX_NAME_LENGTH}
        label={t('name')}
        autoComplete="name"
        disabled={isPending}
      />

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
        deps={['confirmPassword']}
        label={t('password')}
        type="password"
        autoComplete="new-password"
        disabled={isPending}
      />

      <TextField
        control={form.control}
        name="confirmPassword"
        label={t('confirmPassword')}
        type="password"
        autoComplete="new-password"
        disabled={isPending}
      />

      <FormError message={form.formState.errors.root?.message} />

      <Button type="submit" disabled={isPending} size="lg" className="w-full">
        {isPending ? (
          <>
            <Spinner />
            {t('creating')}
          </>
        ) : (
          t('submit')
        )}
      </Button>

      <div className="text-muted-foreground text-sm">
        <span>{t('haveAccount')}</span>{' '}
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
