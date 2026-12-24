'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Check, User } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import {
  updateProfileSchema,
  type UpdateProfile,
} from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface AccountFormProps {
  name: string;
}

export function AccountForm({ name }: Readonly<AccountFormProps>) {
  const t = useTranslations('AccountForm');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<'success' | 'error' | null>(null);

  const form = useForm<UpdateProfile>({
    resolver: zodResolver(updateProfileSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameRequired');
        }
      },
    }),
    defaultValues: { name },
  });

  const handleSubmit = (values: UpdateProfile) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const { error } = await authClient.updateUser(values);

        if (error) {
          setFeedback('error');
          return;
        }

        setFeedback('success');
        router.refresh();
      } catch {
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
                <Input autoComplete="name" disabled={isPending} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {feedback && (
          <p
            role={feedback === 'success' ? 'status' : 'alert'}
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
              <Spinner className="mr-2" />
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
