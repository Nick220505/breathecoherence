import { useState } from 'react';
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
  twoStepCodeSchema,
  type TwoStepCode,
} from '@/features/auth/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface TwoStepCodeFormProps {
  onCancel: () => void;
}

export function TwoStepCodeForm({ onCancel }: Readonly<TwoStepCodeFormProps>) {
  const t = useTranslations('TwoStepCodeForm');
  const router = useRouter();
  const [isBackup, setIsBackup] = useState(false);
  const form = useForm<TwoStepCode>({
    resolver: zodResolver(twoStepCodeSchema, {
      error: () => t('codeRequired'),
    }),
    defaultValues: { code: '' },
  });
  const { isSubmitting } = form.formState;

  const verifyCode = form.handleSubmit(async ({ code }) => {
    try {
      const { error } = isBackup
        ? await authClient.twoFactor.verifyBackupCode({ code })
        : await authClient.twoFactor.verifyTotp({ code });

      if (error) {
        form.setError('code', {
          message:
            error.code && t.has(`errors.${error.code}`)
              ? t(`errors.${error.code}`)
              : t('error'),
        });
        return;
      }

      router.push('/');
      router.refresh();
    } catch {
      form.setError('code', { message: t('error') });
    }
  });

  return (
    <form className="space-y-6" onSubmit={verifyCode}>
      <h2 className="text-center text-lg font-semibold">{t('title')}</h2>
      <FieldGroup>
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="two-step-code">
                {isBackup ? t('backupCode') : t('appCode')}
              </FieldLabel>
              <Input
                {...field}
                key={isBackup ? 'backup' : 'app'}
                id="two-step-code"
                autoFocus
                inputMode={isBackup ? 'text' : 'numeric'}
                autoComplete={isBackup ? 'off' : 'one-time-code'}
                disabled={isSubmitting}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid
                    ? 'two-step-code-hint two-step-code-error'
                    : 'two-step-code-hint'
                }
              />
              <FieldDescription id="two-step-code-hint">
                {isBackup ? t('backupDescription') : t('appDescription')}
              </FieldDescription>
              {fieldState.error && (
                <FieldError id="two-step-code-error">
                  {fieldState.error.message}
                </FieldError>
              )}
            </Field>
          )}
        />
      </FieldGroup>
      <Button
        variant="brand"
        type="submit"
        disabled={isSubmitting}
        className="w-full"
      >
        {isSubmitting ? (
          <>
            <Spinner />
            {t('loading')}
          </>
        ) : (
          t('submit')
        )}
      </Button>
      <div className="flex justify-between">
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          {t('cancel')}
        </Button>
        <Button
          type="button"
          variant="link"
          className="h-auto p-0"
          disabled={isSubmitting}
          onClick={() => {
            form.reset();
            setIsBackup(!isBackup);
          }}
        >
          {isBackup ? t('useApp') : t('useBackup')}
        </Button>
      </div>
    </form>
  );
}
