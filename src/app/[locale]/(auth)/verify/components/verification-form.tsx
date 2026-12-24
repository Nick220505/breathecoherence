'use client';

import Image from 'next/image';
import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2 } from 'lucide-react';
import { motion, stagger } from 'motion/react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { verifySchema, type Verify } from '@/features/auth/validators';
import { Link, useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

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
        const { error } = await authClient.emailOtp.verifyEmail({
          email: verifiedEmail,
          otp: code,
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

        router.push('/');
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  const handleResend = () => {
    form.clearErrors('root');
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
      <motion.div
        initial="initial"
        animate="animate"
        variants={{ animate: { transition: { delayChildren: stagger(0.1) } } }}
        className="w-full max-w-[450px]"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Link
            href="/"
            className="mb-8 flex items-center justify-center gap-2 text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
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
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="overflow-hidden rounded-2xl border border-purple-500/10 bg-white/10 py-6 shadow-xl backdrop-blur-lg dark:bg-gray-950/50"
        >
          <CardHeader className="space-y-2 pb-6">
            <CardTitle className="bg-linear-to-r from-purple-600 to-blue-600 bg-clip-text text-center text-3xl font-bold text-transparent dark:from-purple-400 dark:to-blue-400">
              {t('title')}
            </CardTitle>
            <CardDescription className="text-center text-gray-600 dark:text-gray-400">
              {t('description')}{' '}
              <span className="font-bold text-gray-900 dark:text-gray-100">
                {email}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(handleSubmit)}
                className="space-y-6"
              >
                <input type="hidden" {...form.register('email')} />
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem className="flex flex-col items-center justify-center">
                      <FormControl>
                        <InputOTP
                          maxLength={6}
                          {...field}
                          onChange={(code) => {
                            form.clearErrors('root');
                            field.onChange(code);
                          }}
                          disabled={isPending}
                        >
                          <InputOTPGroup>
                            <InputOTPSlot index={0} />
                            <InputOTPSlot index={1} />
                            <InputOTPSlot index={2} />
                            <InputOTPSlot index={3} />
                            <InputOTPSlot index={4} />
                            <InputOTPSlot index={5} />
                          </InputOTPGroup>
                        </InputOTP>
                      </FormControl>
                      <FormMessage />
                      {form.formState.errors.root && (
                        <p
                          role="alert"
                          className="flex items-center gap-1 pt-2 text-sm text-red-500"
                        >
                          <AlertCircle className="h-4 w-4" />
                          {form.formState.errors.root.message}
                        </p>
                      )}
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  disabled={isPending}
                  className="w-full transform bg-linear-to-r from-purple-600 to-blue-600 text-white shadow-lg transition-all duration-300 hover:scale-[1.02] hover:from-purple-700 hover:to-blue-700 hover:shadow-xl"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      {t('loading')}
                    </>
                  ) : (
                    t('submit')
                  )}
                </Button>
                <p className="text-center text-sm text-gray-600 dark:text-gray-400">
                  {t('noCode')}{' '}
                  <Button
                    type="button"
                    variant="link"
                    disabled={isPending}
                    onClick={handleResend}
                    className="h-auto p-0 font-medium text-purple-600 hover:text-purple-500 dark:text-purple-400 dark:hover:text-purple-300"
                  >
                    {t('resend')}
                  </Button>
                </p>
                <p className="text-center text-sm text-gray-600 dark:text-gray-400">
                  {t('existingAccount')}
                </p>
              </form>
            </Form>
          </CardContent>
        </motion.div>
      </motion.div>
    </div>
  );
}
