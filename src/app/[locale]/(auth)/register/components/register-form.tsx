'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AtSign, Lock, Shield, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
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
      <div className="enter-rise">
        <TextField
          control={form.control}
          name="name"
          label={t('name')}
          icon={User}
          autoComplete="name"
          placeholder={t('placeholder.name')}
          disabled={isPending}
        />
      </div>

      <div className="enter-rise">
        <TextField
          control={form.control}
          name="email"
          label={t('email')}
          icon={AtSign}
          autoComplete="email"
          type="email"
          placeholder={t('placeholder.email')}
          disabled={isPending}
        />
      </div>

      <div className="enter-rise">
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
      </div>

      <div className="enter-rise">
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
      </div>

      <FormError message={form.formState.errors.root?.message} />

      <div className="enter-rise">
        <Button
          variant="brand"
          type="submit"
          disabled={isPending}
          className="w-full transform shadow-lg transition-all duration-300 hover:scale-[1.02] hover:shadow-xl"
        >
          {isPending ? (
            <>
              <Spinner />
              {t('creating')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
      </div>

      <div className="enter-rise text-muted-foreground mt-6 text-center text-sm">
        <span>{t('haveAccount')}</span>{' '}
        <Link
          href="/login"
          className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors"
        >
          {t('login')}
        </Link>
      </div>
    </form>
  );
}
