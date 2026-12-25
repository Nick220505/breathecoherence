'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, AtSign } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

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
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import {
  changeEmailSchema,
  type ChangeEmail,
} from '@/features/auth/validators';
import { authClient } from '@/lib/auth-client';

interface ChangeEmailFormProps {
  email: string;
  onCodeSent: (newEmail: string) => void;
}

export function ChangeEmailForm({
  email,
  onCodeSent,
}: Readonly<ChangeEmailFormProps>) {
  const t = useTranslations('ChangeEmailForm');
  const [isPending, startTransition] = useTransition();

  const form = useForm<ChangeEmail>({
    resolver: zodResolver(changeEmailSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'newEmail' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
      },
    }),
    defaultValues: { newEmail: email },
  });

  const handleSubmit = ({ newEmail }: ChangeEmail) => {
    form.clearErrors('root');

    if (newEmail.toLowerCase() === email.toLowerCase()) {
      form.setError('newEmail', { message: t('validation.sameEmail') });
      return;
    }

    startTransition(async () => {
      try {
        const { error } = await authClient.emailOtp.requestEmailChange({
          newEmail,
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

        onCodeSent(newEmail);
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
          name="newEmail"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <AtSign className="h-4 w-4" />
                {t('email')}
              </FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="email"
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormDescription>{t('description')}</FormDescription>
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
              {t('sending')}
            </>
          ) : (
            t('submit')
          )}
        </Button>
      </form>
    </Form>
  );
}
