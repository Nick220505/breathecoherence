'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from '@/components/ui/input-otp';
import { Spinner } from '@/components/ui/spinner';
import {
  confirmEmailChangeSchema,
  type ConfirmEmailChange,
} from '@/features/auth/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface ConfirmEmailChangeFormProps {
  newEmail: string;
  onFinish: () => void;
}

export function ConfirmEmailChangeForm({
  newEmail,
  onFinish,
}: Readonly<ConfirmEmailChangeFormProps>) {
  const t = useTranslations('ConfirmEmailChangeForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<ConfirmEmailChange>({
    resolver: zodResolver(confirmEmailChangeSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'code') {
          return t('validation.codeLength');
        }
      },
    }),
    defaultValues: { newEmail, code: '' },
  });

  const handleSubmit = ({ code }: ConfirmEmailChange) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.changeEmail({
          newEmail,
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

        toast.success(t('success'));
        onFinish();
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <input type="hidden" {...form.register('newEmail')} />
        <FormField
          control={form.control}
          name="code"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('code')}</FormLabel>
              <FormDescription>
                {t('description', { newEmail })}
              </FormDescription>
              <FormControl>
                <InputOTP maxLength={6} {...field} disabled={isPending}>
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

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Spinner className="mr-2" />
                {t('confirming')}
              </>
            ) : (
              t('submit')
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={onFinish}
          >
            {t('cancel')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
