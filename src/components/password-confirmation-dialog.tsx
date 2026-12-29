import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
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
} from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import {
  currentPasswordSchema,
  type CurrentPassword,
} from '@/features/auth/validators';
import type { ErrorResponse } from '@/lib/types';

interface PasswordConfirmationDialogProps {
  open: boolean;
  onConfirmed: () => void;
  onCancel: () => void;
}

/** Place it inside the dialog that sends the change, so that one stays open. */
export function PasswordConfirmationDialog({
  open,
  onConfirmed,
  onCancel,
}: Readonly<PasswordConfirmationDialogProps>) {
  const t = useTranslations('PasswordConfirmationDialog');
  const form = useForm<CurrentPassword>({
    resolver: zodResolver(currentPasswordSchema, {
      error: () => t('passwordRequired'),
    }),
    defaultValues: { password: '' },
  });
  const { isSubmitting, errors } = form.formState;

  const confirmPassword = form.handleSubmit(async (values) => {
    try {
      const response = await fetch('/api/password-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (response.ok) {
        form.reset();
        onConfirmed();
        return;
      }

      const { errorCode }: ErrorResponse = await response.json();
      const field =
        errorCode === 'IncorrectPasswordError' ? 'password' : 'root';
      form.setError(field, {
        message: errorCode && t.has(errorCode) ? t(errorCode) : t('error'),
      });
    } catch {
      form.setError('root', { message: t('error') });
    }
  });

  /** React also gives this event to the form of the dialog behind. */
  const handleSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.stopPropagation();
    await confirmPassword(event);
  };

  const handleOpenChange = (isOpen: boolean) => {
    if (isOpen || isSubmitting) return;
    form.reset();
    onCancel();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form className="grid gap-4" onSubmit={handleSubmit}>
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
            disabled={isSubmitting}
          />
          <FormError message={errors.root?.message} />
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  variant="outline"
                  type="button"
                  disabled={isSubmitting}
                />
              }
            >
              {t('cancel')}
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner />
                  {t('checking')}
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
