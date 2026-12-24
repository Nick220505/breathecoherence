'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Lock, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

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
import {
  changePasswordSchema,
  type ChangePassword,
} from '@/features/auth/validators';
import { authClient } from '@/lib/auth-client';

export function ChangePasswordForm() {
  const t = useTranslations('ChangePasswordForm');
  const [isPending, startTransition] = useTransition();

  const form = useForm<ChangePassword>({
    resolver: zodResolver(changePasswordSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'currentPassword' && issue.code === 'too_small') {
          return t('validation.currentPasswordRequired');
        }
        if (path === 'newPassword' && issue.code === 'too_small') {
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
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const handleSubmit = ({ currentPassword, newPassword }: ChangePassword) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.changePassword({
          currentPassword,
          newPassword,
          revokeOtherSessions: true,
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

        form.reset();
        toast.success(t('success'));
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="currentPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                {t('currentPassword')}
              </FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="current-password"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Lock className="h-4 w-4" />
                {t('newPassword')}
              </FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                {t('confirmPassword')}
              </FormLabel>
              <FormControl>
                <Input
                  type="password"
                  autoComplete="new-password"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {form.formState.errors.root && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-md bg-red-500/10 p-3 text-sm text-red-600"
          >
            <AlertCircle className="h-4 w-4" />
            {form.formState.errors.root.message}
          </p>
        )}

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? (
            <>
              <Spinner className="mr-2" />
              {t('saving')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
      </form>
    </Form>
  );
}
