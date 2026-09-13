'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, AtSign, Check, Loader2, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useSession } from 'next-auth/react';
import {
  profileUpdateSchema,
  type ProfileUpdate,
} from '@/features/users/validators';
import type { ErrorResponse } from '@/lib/types';

interface AccountFormProps {
  name: string;
  email: string;
}

export default function AccountForm({
  name,
  email,
}: Readonly<AccountFormProps>) {
  const t = useTranslations('AccountPage');
  const { update } = useSession();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<'success' | 'error' | null>(null);

  const form = useForm<ProfileUpdate>({
    resolver: zodResolver(profileUpdateSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameRequired');
        }
        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
      },
    }),
    defaultValues: { name, email },
  });

  const handleSubmit = async (values: ProfileUpdate) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const response = await fetch('/api/users/me', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        });

        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          if (errorCode && t.has(errorCode)) {
            throw new Error(t(errorCode));
          }
          throw new Error(t('error'));
        }

        form.clearErrors();
        await update(values);
        setFeedback('success');
      } catch (error) {
        setFeedback('error');
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <User className="h-4 w-4" />
                {t('name')}
              </FormLabel>
              <FormControl>
                <Input disabled={isPending} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                <AtSign className="h-4 w-4" />
                {t('email')}
              </FormLabel>
              <FormControl>
                <Input type="email" disabled={isPending} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {feedback && (
          <p
            className={`flex items-center gap-2 rounded-md p-3 text-sm ${feedback === 'success' ? 'bg-green-500/10 text-green-700' : 'bg-red-500/10 text-red-600'}`}
          >
            {feedback === 'success' ? (
              <>
                <Check className="h-4 w-4" />
                {t('success')}
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4" />
                {t('error')}
              </>
            )}
          </p>
        )}

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t('saving')}
            </>
          ) : (
            t('save')
          )}
        </Button>
      </form>
    </Form>
  );
}
