'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Form } from '@/components/ui/form';
import { Spinner } from '@/components/ui/spinner';
import type { UserSummary } from '@/features/users/types';
import { updateUserSchema, type UpdateUser } from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { UserFormFields } from './user-form-fields';

interface EditUserDialogProps extends React.ComponentProps<typeof Dialog> {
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
        const { error } = await authClient.admin.updateUser({
          userId: user.id,
          data: values,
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

        toast.success(t('updatedTitle'), {
          description: t('updatedDescription', { name: values.name }),
        });
        onOpenChange?.(false);
        router.refresh();
      } catch {
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <DialogHeader>
              <DialogTitle>{t('editUser')}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('editFormDescription')}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <UserFormFields />

              {form.formState.errors.root && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {form.formState.errors.root.message}
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline" type="button">
                  {t('cancel')}
                </Button>
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Spinner className="mr-2" />
                    {t('editing')}
                  </>
                ) : (
                  <>{t('edit')}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
