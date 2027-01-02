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
import type { UserSummary } from '@/features/users/types';
import { updateUserSchema, type UpdateUser } from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { UserFormFields } from './user-form-fields';

const ERROR_FIELDS: Partial<Record<string, keyof UpdateUser>> = {
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'email',
  INVALID_EMAIL: 'email',
};

interface EditUserDialogProps extends ControlledDialogProps {
  user: UserSummary;
}

export function EditUserDialog({
  user,
  onOpenChange,
  ...props
}: Readonly<EditUserDialogProps>) {
  const t = useTranslations('EditUserDialog');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { sendConfirmed, passwordDialog } = usePasswordConfirmation();

  const form = useForm<UpdateUser>({
    resolver: zodResolver(updateUserSchema, {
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
    defaultValues: {
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });

  const handleSubmit = (values: UpdateUser) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await sendConfirmed(() =>
          authClient.admin.updateUser({
            userId: user.id,
            data: values,
          }),
        );

        if (error) {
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

        toast.success(t('updatedTitle'), {
          description: t('updatedDescription', { name: values.name }),
        });
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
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
              <DialogTitle>{t('editUser')}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('editFormDescription')}
              </DialogDescription>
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
                    {t('editing')}
                  </>
                ) : (
                  t('edit')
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
