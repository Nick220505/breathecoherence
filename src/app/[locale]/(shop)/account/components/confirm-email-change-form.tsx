'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { CodeInput } from '@/components/code-input';
import { FormError } from '@/components/form-error';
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
                <CodeInput {...field} disabled={isPending} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormError message={form.formState.errors.root?.message} />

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
