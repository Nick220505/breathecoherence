'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import { FormError } from '@/components/form-error';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import {
  currentPasswordSchema,
  type CurrentPassword,
} from '@/features/auth/validators';
import { getPathname } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';
import type { ErrorResponse } from '@/lib/types';

export function DeleteAccount() {
  const t = useTranslations('DeleteAccount');
  const locale = useLocale();
  const [isOpen, setIsOpen] = useState(false);
  const form = useForm<CurrentPassword>({
    resolver: zodResolver(currentPasswordSchema, {
      error: () => t('passwordRequired'),
    }),
    defaultValues: { password: '' },
  });
  const { isSubmitting, isSubmitSuccessful, errors } = form.formState;
  const isDeleting = isSubmitting || isSubmitSuccessful;

  const handleOpenChange = (open: boolean) => {
    if (isDeleting) return;
    form.reset();
    setIsOpen(open);
  };

  const deleteAccount = form.handleSubmit(async (values) => {
    try {
      const response = await fetch('/api/account-deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!response.ok) {
        const { errorCode }: ErrorResponse = await response.json();
        const field =
          errorCode === 'IncorrectPasswordError' ? 'password' : 'root';
        form.setError(field, {
          message:
            errorCode && t.has(`errors.${errorCode}`)
              ? t(`errors.${errorCode}`)
              : t('error'),
        });
        return;
      }
    } catch {
      form.setError('root', { message: t('error') });
      return;
    }

    await authClient.signOut().catch(() => undefined);
    window.location.assign(getPathname({ href: '/', locale }));
  });

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>
        {t('open')}
      </DialogTrigger>
      <DialogContent>
        <form className="grid gap-4" onSubmit={deleteAccount}>
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>
          <TextField
            control={form.control}
            name="password"
            label={t('password')}
            type="password"
            autoComplete="current-password"
            disabled={isDeleting}
          />
          <FormError message={errors.root?.message} />
          <DialogFooter>
            <DialogClose
              render={
                <Button variant="outline" type="button" disabled={isDeleting} />
              }
            >
              {t('cancel')}
            </DialogClose>
            <Button type="submit" variant="destructive" disabled={isDeleting}>
              {isDeleting ? (
                <>
                  <Spinner />
                  {t('deleting')}
                </>
              ) : (
                t('confirm')
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
