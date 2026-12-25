'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
import { PasswordField } from '@/components/password-field';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Spinner } from '@/components/ui/spinner';
import {
  resetPasswordSchema,
  type ResetPassword,
} from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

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
          form.setError('root', {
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
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        onChange={() => form.clearErrors('root')}
        className="space-y-6"
      >
        <p className="text-center text-sm text-gray-600 dark:text-gray-400">
          {t('codeSentTo')}{' '}
          <span className="font-bold text-gray-900 dark:text-gray-100">
            {email}
          </span>
        </p>

        <input type="hidden" {...form.register('email')} />

        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem className="flex flex-col items-center justify-center">
              <FormLabel className="flex items-center gap-2">
                <KeyRound className="h-4 w-4" />
                {t('code')}
              </FormLabel>
              <FormControl>
                <CodeInput {...field} disabled={isPending} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <PasswordField
          control={form.control}
          name="password"
          label={t('password')}
          autoComplete="new-password"
          placeholder={t('placeholder.password')}
          disabled={isPending}
        />

        <PasswordField
          control={form.control}
          name="confirmPassword"
          label={t('confirmPassword')}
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
              <Spinner className="mr-2" />
              {t('loading')}
            </>
          ) : (
            t('submit')
          )}
        </Button>

        <div className="text-center text-sm text-gray-600 dark:text-gray-400">
          <Link
            href="/forgot-password"
            className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors"
          >
            {t('requestNewCode')}
          </Link>
        </div>
      </form>
    </Form>
  );
}
