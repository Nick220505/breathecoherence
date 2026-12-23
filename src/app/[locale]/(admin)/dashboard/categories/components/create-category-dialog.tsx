'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Info, Loader2, Tags } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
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
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/features/categories/schema';
import {
  createCategorySchema,
  type CreateCategory,
} from '@/features/categories/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface CreateCategoryDialogProps extends React.ComponentProps<
  typeof Dialog
> {}

export function CreateCategoryDialog({
  onOpenChange,
  ...props
}: Readonly<CreateCategoryDialogProps>) {
  const t = useTranslations('CreateCategoryDialog');
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<CreateCategory>({
    resolver: zodResolver(createCategorySchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.nameMin');
        }
        if (path === 'description' && issue.code === 'too_small') {
          return t('validation.descriptionMin');
        }
      },
    }),
    defaultValues: { name: '', description: '' },
  });

  const handleSubmit = async (values: CreateCategory) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(`/api/categories?locale=${locale}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t('error');
          form.setError('root', { message: errorMessage });
          return;
        }
        const category: Category = await response.json();
        toast.success(t('createdTitle'), {
          description: t('createdDescription', { name: category.name }),
        });
        onOpenChange?.(false);
        form.reset();
        router.refresh();
      } catch (error) {
        console.error('Error creating category:', error);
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
              <DialogTitle>{t('addCategory')}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('formDescription')}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Tags className="h-4 w-4" />
                      {t('name')}
                    </FormLabel>
                    <FormControl>
                      <Input placeholder={t('placeholder.name')} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Info className="h-4 w-4" />
                      {t('description')}
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder={t('placeholder.description')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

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
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
