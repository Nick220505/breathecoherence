'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, AtSign, Check, Loader2, User } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useSession } from 'next-auth/react';

const accountFormSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
});

type AccountFormValues = z.infer<typeof accountFormSchema>;

export default function AccountForm({
  name,
  email,
}: Readonly<AccountFormValues>) {
  const t = useTranslations('AccountPage');
  const { update } = useSession();
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<'success' | 'error' | null>(null);

  const form = useForm<AccountFormValues>({
    resolver: zodResolver(accountFormSchema, {
      error: (issue) => {
        if (issue.path?.[0] === 'name') return t('validation.nameRequired');
        if (issue.path?.[0] === 'email') return t('validation.emailInvalid');
      },
    }),
    defaultValues: { name, email },
  });

  const onSubmit = async (values: AccountFormValues) => {
    setIsSaving(true);
    setFeedback(null);

    try {
      const response = await fetch('/api/users/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });

      if (!response.ok) throw new Error('Account update failed');

      await update(values);
      setFeedback('success');
    } catch {
      setFeedback('error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="account-name">
          <User className="h-4 w-4" />
          {t('name')}
        </Label>
        <Input
          id="account-name"
          disabled={isSaving}
          {...form.register('name')}
        />
        {form.formState.errors.name && (
          <p className="text-destructive text-sm">
            {form.formState.errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="account-email">
          <AtSign className="h-4 w-4" />
          {t('email')}
        </Label>
        <Input
          id="account-email"
          type="email"
          disabled={isSaving}
          {...form.register('email')}
        />
        {form.formState.errors.email && (
          <p className="text-destructive text-sm">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      {feedback && (
        <p
          className={`flex items-center gap-2 rounded-md p-3 text-sm ${feedback === 'success' ? 'bg-green-500/10 text-green-700' : 'bg-red-500/10 text-red-600'}`}
        >
          {feedback === 'success' ? (
            <Check className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          {feedback === 'success' ? t('success') : t('error')}
        </p>
      )}

      <Button type="submit" disabled={isSaving} className="w-full sm:w-auto">
        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isSaving ? t('saving') : t('save')}
      </Button>
    </form>
  );
}
