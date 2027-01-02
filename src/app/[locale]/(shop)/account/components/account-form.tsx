'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { MAX_NAME_LENGTH } from '@/features/auth/constants';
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
    <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
      <TextField
        control={form.control}
        name="name"
        maxLength={MAX_NAME_LENGTH}
        label={t('name')}
        autoComplete="name"
        disabled={isPending}
      />

      {feedback === 'success' && (
        <p
          role="status"
          className="bg-success text-success-foreground flex items-center gap-2 rounded-lg p-3 text-sm"
        >
          <Check className="size-4" />
          {t('success')}
        </p>
      )}
      {feedback === 'error' && <FormError message={t('error')} />}

      <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
        {isPending ? (
          <>
            <Spinner />
            {t('saving')}
          </>
        ) : (
          t('save')
        )}
      </Button>
    </form>
  );
}
