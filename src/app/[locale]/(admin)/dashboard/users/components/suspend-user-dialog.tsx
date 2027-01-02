'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { FormError } from '@/components/form-error';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import type { UserSummary } from '@/features/users/types';
import {
  suspensionReasonSchema,
  type SuspensionReason,
} from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

interface SuspendUserDialogProps extends ControlledDialogProps {
  user: UserSummary;
}

export function SuspendUserDialog({
  user,
  onOpenChange,
  ...props
}: Readonly<SuspendUserDialogProps>) {
  const t = useTranslations('SuspendUserDialog');
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();
  const form = useForm<SuspensionReason>({
    resolver: zodResolver(suspensionReasonSchema, {
      error: () => t('reasonTooLong'),
    }),
    defaultValues: { banReason: '' },
  });
  const isSubmitting = form.formState.isSubmitting || isRefreshing;

  const suspendUser = form.handleSubmit(async ({ banReason }) => {
    try {
      const { error } = await sendConfirmed(() =>
        authClient.admin.banUser({
          userId: user.id,
          banReason,
        }),
      );

      if (error) {
        form.setError('root', {
          message:
            error.code && t.has(`errors.${error.code}`)
              ? t(`errors.${error.code}`)
              : t('error'),
        });
        return;
      }

      toast.success(t('suspendedTitle'), {
        description: t('suspendedDescription', { name: user.name }),
      });
      startTransition(() => {
        router.refresh();
        onOpenChange?.(false);
      });
    } catch {
      form.setError('root', { message: t('error') });
    }
  });

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <form className="grid gap-4" onSubmit={suspendUser}>
          <DialogHeader>
            <DialogTitle>{t('title', { name: user.name })}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <FieldGroup>
            <Controller
              control={form.control}
              name="banReason"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="suspension-reason">
                    {t('reason')}
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="suspension-reason"
                    disabled={isSubmitting}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'suspension-reason-hint suspension-reason-error'
                        : 'suspension-reason-hint'
                    }
                  />
                  <FieldDescription id="suspension-reason-hint">
                    {t('reasonHint')}
                  </FieldDescription>
                  <FieldError
                    id="suspension-reason-error"
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />
          </FieldGroup>

          <FormError message={form.formState.errors.root?.message} />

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
            <Button variant="destructive" type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Spinner />
                  {t('suspending')}
                </>
              ) : (
                t('suspend')
              )}
            </Button>
          </DialogFooter>
        </form>
        <PasswordConfirmationDialog {...passwordDialog} />
      </DialogContent>
    </Dialog>
  );
}
