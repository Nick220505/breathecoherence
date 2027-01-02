import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  currentPasswordSchema,
  type CurrentPassword,
} from '@/features/auth/validators';

interface CurrentPasswordFormProps {
  hint: string;
  onConfirm: (password: string) => Promise<string | undefined>;
  onCancel: () => void;
}

export function CurrentPasswordForm({
  hint,
  onConfirm,
  onCancel,
}: Readonly<CurrentPasswordFormProps>) {
  const t = useTranslations('CurrentPasswordForm');
  const form = useForm<CurrentPassword>({
    resolver: zodResolver(currentPasswordSchema, {
      error: () => t('passwordRequired'),
    }),
    defaultValues: { password: '' },
  });
  const { isSubmitting } = form.formState;

  const confirmPassword = form.handleSubmit(async ({ password }) => {
    try {
      const errorCode = await onConfirm(password);
      if (!errorCode) return;
      form.setError('password', {
        message: t.has(`errors.${errorCode}`)
          ? t(`errors.${errorCode}`)
          : t('error'),
      });
    } catch {
      form.setError('password', { message: t('error') });
    }
  });

  return (
    <form className="max-w-md space-y-4" onSubmit={confirmPassword}>
      <TextField
        control={form.control}
        name="password"
        label={t('password')}
        description={hint}
        type="password"
        autoComplete="current-password"
        disabled={isSubmitting}
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <Spinner />
              {t('loading')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
