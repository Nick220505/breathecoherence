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
          form.setError('root', { message: t('error') });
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
              {t('loading')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
      </div>

      <div className="enter-rise text-muted-foreground mt-6 text-center text-sm">
        <span>{t('rememberPassword')}</span>{' '}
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
