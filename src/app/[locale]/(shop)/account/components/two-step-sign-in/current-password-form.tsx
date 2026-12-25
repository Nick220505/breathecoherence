import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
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
      <FieldGroup>
        <Controller
          control={form.control}
          name="password"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="two-step-password">
                {t('password')}
              </FieldLabel>
              <Input
                {...field}
                id="two-step-password"
                type="password"
                autoComplete="current-password"
                disabled={isSubmitting}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid
                    ? 'two-step-password-hint two-step-password-error'
                    : 'two-step-password-hint'
                }
              />
              <FieldDescription id="two-step-password-hint">
                {hint}
              </FieldDescription>
              {fieldState.error && (
                <FieldError id="two-step-password-error">
                  {fieldState.error.message}
                </FieldError>
              )}
            </Field>
          )}
        />
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Spinner />}
          {isSubmitting ? t('loading') : t('submit')}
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
