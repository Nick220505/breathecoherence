'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Shield } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  changePasswordSchema,
  type ChangePassword,
} from '@/features/auth/validators';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof ChangePassword>> = {
  INVALID_PASSWORD: 'currentPassword',
  PASSWORD_TOO_SHORT: 'newPassword',
  PASSWORD_TOO_LONG: 'newPassword',
  PASSWORD_COMPROMISED: 'newPassword',
};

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
          const field = ERROR_FIELDS[error.code ?? ''] ?? 'root';
          form.setError(field, {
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
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
      <TextField
        control={form.control}
        name="currentPassword"
        label={t('currentPassword')}
        icon={Lock}
        type="password"
        autoComplete="current-password"
        disabled={isPending}
      />

      <TextField
        control={form.control}
        name="newPassword"
        deps={['confirmPassword']}
        label={t('newPassword')}
        icon={Lock}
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
        icon={Shield}
        disabled={isPending}
      />

      <FormError message={form.formState.errors.root?.message} />

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? (
          <>
            <Spinner />
            {t('saving')}
          </>
        ) : (
          t('submit')
        )}
      </Button>
    </form>
  );
}
