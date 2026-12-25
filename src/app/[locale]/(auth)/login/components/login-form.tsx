'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, AtSign, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { loginSchema, type Login } from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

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
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(handleSubmit)}
        onChange={() => form.clearErrors('root')}
        className="space-y-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <AtSign className="h-4 w-4" />
                  {t('email')}
                </FormLabel>
                <FormControl>
                  <Input
                    autoComplete="email"
                    type="email"
                    placeholder={t('placeholder.email')}
                    disabled={isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center gap-2">
                  <Lock className="h-4 w-4" />
                  {t('password')}
                </FormLabel>
                <FormControl>
                  <Input
                    autoComplete="current-password"
                    type="password"
                    placeholder={t('placeholder.password')}
                    disabled={isPending}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
                <div className="text-right text-sm">
                  <Link
                    href="/forgot-password"
                    className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors"
                  >
                    {t('forgotPassword')}
                  </Link>
                </div>
              </FormItem>
            )}
          />
        </motion.div>

        {form.formState.errors.root && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center justify-center gap-1 rounded-lg bg-red-500/10 p-3 text-center text-sm text-red-500"
          >
            <AlertCircle className="h-4 w-4" />
            {form.formState.errors.root.message}
          </motion.p>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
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
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 text-center text-sm text-gray-600 dark:text-gray-400"
        >
          <span>{t('noAccount')}</span>{' '}
          <Link
            href="/register"
            className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 font-medium transition-colors"
          >
            {t('register')}
          </Link>
        </motion.div>
      </form>
    </Form>
  );
}
