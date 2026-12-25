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
import { createUserSchema, type CreateUser } from '@/features/users/validators';
import { useRouter } from '@/i18n/navigation';
import { authClient } from '@/lib/auth-client';

import { UserFormFields } from './user-form-fields';

interface CreateUserDialogProps extends React.ComponentProps<typeof Dialog> {}

export function CreateUserDialog({
  onOpenChange,
  ...props
}: Readonly<CreateUserDialogProps>) {
  const t = useTranslations('CreateUserDialog');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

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
        if (path === 'password' && issue.code === 'too_small') {
          return t('validation.passwordMin');
        }
      },
    }),
    defaultValues: { name: '', email: '', password: '', role: 'USER' },
  });

  const handleSubmit = ({ name, email, password, role }: CreateUser) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const { error } = await authClient.admin.createUser({
          name,
          email,
          password,
          role,
          data: { emailVerified: true },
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

        form.reset();
        toast.success(t('createdTitle'), {
          description: t('createdDescription', { name }),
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
              <DialogTitle>{t('addUser')}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('formDescription')}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <UserFormFields hasPassword />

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
                    {t('adding')}
                  </>
                ) : (
                  <>{t('add')}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
