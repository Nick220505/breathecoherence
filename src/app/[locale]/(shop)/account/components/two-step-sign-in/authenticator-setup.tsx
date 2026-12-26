import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { QRCodeSVG } from 'qrcode.react';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Field,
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
import { authClient } from '@/lib/auth-client';

interface AuthenticatorSetupProps {
  authenticatorUri: string;
  onVerified: () => void;
  onCancel: () => void;
}

export function AuthenticatorSetup({
  authenticatorUri,
  onVerified,
  onCancel,
}: Readonly<AuthenticatorSetupProps>) {
  const t = useTranslations('AuthenticatorSetup');
  const form = useForm<TwoStepCode>({
    resolver: zodResolver(twoStepCodeSchema, {
      error: () => t('codeRequired'),
    }),
    defaultValues: { code: '' },
  });
  const { isSubmitting } = form.formState;
  const secretKey = new URL(authenticatorUri).searchParams.get('secret');

  const verifyCode = form.handleSubmit(async ({ code }) => {
    try {
      const { error } = await authClient.twoFactor.verifyTotp({ code });
      if (!error) {
        onVerified();
        return;
      }
      form.setError('code', {
        message:
          error.code && t.has(`errors.${error.code}`)
            ? t(`errors.${error.code}`)
            : t('error'),
      });
    } catch {
      form.setError('code', { message: t('error') });
    }
  });

  return (
    <form className="max-w-md space-y-4" onSubmit={verifyCode}>
      <p className="text-sm">{t('scan')}</p>
      <div className="w-fit rounded-lg border bg-white p-3">
        <QRCodeSVG
          value={authenticatorUri}
          size={176}
          title={t('imageLabel')}
        />
      </div>
      <div className="space-y-1 text-sm">
        <p>{t('manual')}</p>
        <code className="bg-muted block rounded-md p-2 break-all">
          {secretKey}
        </code>
      </div>
      <FieldGroup>
        <Controller
          control={form.control}
          name="code"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="authenticator-code">{t('code')}</FieldLabel>
              <Input
                {...field}
                id="authenticator-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                disabled={isSubmitting}
                aria-invalid={fieldState.invalid}
                aria-describedby={
                  fieldState.invalid ? 'authenticator-code-error' : undefined
                }
              />
              {fieldState.error && (
                <FieldError id="authenticator-code-error">
                  {fieldState.error.message}
                </FieldError>
              )}
            </Field>
          )}
        />
      </FieldGroup>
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
