'use client';

import Image from 'next/image';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Field, FieldError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { verifySchema, type Verify } from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

const ERROR_FIELDS: Partial<Record<string, keyof Verify>> = {
  INVALID_OTP: 'code',
  OTP_EXPIRED: 'code',
  TOO_MANY_ATTEMPTS: 'code',
};

interface VerificationFormProps {
  email: string;
}

export function VerificationForm({ email }: Readonly<VerificationFormProps>) {
  const t = useTranslations('VerificationForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<Verify>({
    resolver: zodResolver(verifySchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (
          path === 'code' &&
          (issue.code === 'too_small' ||
            issue.code === 'too_big' ||
            issue.code === 'invalid_format')
        ) {
          return t('validation.codeLength');
        }
      },
    }),
    defaultValues: { email, code: '' },
  });

  const handleSubmit = ({ email: verifiedEmail, code }: Verify) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { data, error } = await authClient.emailOtp.verifyEmail({
          email: verifiedEmail,
          otp: code,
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

        if (!data.token) {
          toast.info(t('alreadyConfirmed'));
          router.push('/login');
          return;
        }

        router.push('/');
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  const handleResend = () => {
    form.clearErrors();
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.sendVerificationOtp({
          email,
          type: 'email-verification',
        });

        if (error) {
          toast.error(t('resendError'));
          return;
        }

        form.resetField('code');
        toast.success(t('resendSuccess'));
      } catch {
        toast.error(t('resendError'));
      }
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-[450px]">
        <div className="enter-rise">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground mb-8 flex items-center justify-center gap-2 transition-colors"
          >
            <div className="relative h-16 w-48">
              <Image
                src="/images/BC-logo-transp-120.png"
                alt="Breathe Coherence"
                fill
                sizes="(max-width: 192px) 100vw, 192px"
                className="object-contain transition-all duration-300 dark:invert"
                loading="eager"
              />
            </div>
          </Link>
        </div>

        <div className="enter-rise border-brand-500/10 dark:bg-background/50 overflow-hidden rounded-2xl border bg-white/10 py-6 shadow-xl backdrop-blur-lg">
          <CardHeader className="space-y-2 pb-6">
            <CardTitle className="text-brand-gradient text-center text-3xl font-bold">
              {t('title')}
            </CardTitle>
            <CardDescription className="text-muted-foreground text-center">
              {t('description')}{' '}
              <span className="text-foreground font-bold">{email}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6"
            >
              <input type="hidden" {...form.register('email')} />
              <Controller
                control={form.control}
                name="code"
                render={({ field, fieldState }) => (
                  <Field
                    data-invalid={fieldState.invalid}
                    className="items-center [&>*]:w-auto"
                  >
                    <CodeInput
                      {...field}
                      aria-label={t('code')}
                      onChange={(code) => {
                        form.clearErrors('root');
                        field.onChange(code);
                      }}
                      disabled={isPending}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid
                          ? 'verification-code-error'
                          : undefined
                      }
                    />
                    <FieldError
                      id="verification-code-error"
                      errors={[fieldState.error]}
                    />
                    <FormError message={form.formState.errors.root?.message} />
                  </Field>
                )}
              />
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
              <p className="text-muted-foreground text-center text-sm">
                {t('noCode')}{' '}
                <Button
                  type="button"
                  variant="link"
                  disabled={isPending}
                  onClick={handleResend}
                  className="text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 h-auto p-0 font-medium"
                >
                  {t('resend')}
                </Button>
              </p>
              <p className="text-muted-foreground text-center text-sm">
                {t('existingAccount')}
              </p>
            </form>
          </CardContent>
        </div>
      </div>
    </div>
  );
}
