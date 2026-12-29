'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { FormProvider, useForm } from 'react-hook-form';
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
import { Spinner } from '@/components/ui/spinner';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import { createUserSchema, type CreateUser } from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { UserFormFields } from './user-form-fields';

const ERROR_FIELDS: Partial<Record<string, keyof CreateUser>> = {
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'email',
  INVALID_EMAIL: 'email',
};

interface CreateUserDialogProps extends ControlledDialogProps {}

export function CreateUserDialog({
  onOpenChange,
  ...props
}: Readonly<CreateUserDialogProps>) {
  const t = useTranslations('CreateUserDialog');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const form = useForm<CreateUser>({
    resolver: zodResolver(createUserSchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameMin');
        }
        if (path === 'email' && issue.code === 'invalid_format') {
          return t('validation.emailInvalid');
        }
        if (path === 'role' && issue.code === 'invalid_value') {
          return t('validation.roleInvalid');
        }
      },
    }),
    defaultValues: { name: '', email: '', role: 'USER' },
  });

  const handleSubmit = ({ name, email, role }: CreateUser) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await sendConfirmed(() =>
          authClient.admin.createUser({
            name,
            email,
            role,
            data: { emailVerified: true },
          }),
        );

        const isInvitationLost = error?.code === 'EmailNotSentError';
        if (error && !isInvitationLost) {
          const field = ERROR_FIELDS[error.code ?? ''] ?? 'root';
          form.setError(
            field,
            {
              message:
                error.code && t.has(`errors.${error.code}`)
                  ? t(`errors.${error.code}`)
                  : t('error'),
            },
            { shouldFocus: true },
          );
          return;
        }

        if (isInvitationLost) {
          toast.warning(t('createdTitle'), {
            description: t('invitationNotSent', { name }),
          });
        } else {
          toast.success(t('createdTitle'), {
            description: t('createdDescription', { name }),
          });
        }
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
          form.reset();
        });
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <FormProvider {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <DialogHeader>
              <DialogTitle>{t('addUser')}</DialogTitle>
              <DialogDescription>{t('formDescription')}</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <UserFormFields />

              <FormError message={form.formState.errors.root?.message} />
            </div>

            <DialogFooter>
              <DialogClose render={<Button variant="outline" type="button" />}>
                {t('cancel')}
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Spinner />
                    {t('adding')}
                  </>
                ) : (
                  t('add')
                )}
              </Button>
            </DialogFooter>
          </form>
        </FormProvider>
        <PasswordConfirmationDialog {...passwordDialog} />
      </DialogContent>
    </Dialog>
  );
}
