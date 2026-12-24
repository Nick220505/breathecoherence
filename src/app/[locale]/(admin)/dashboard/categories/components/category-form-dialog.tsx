'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Info, Tags } from 'lucide-react';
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
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/features/categories/schema';
import {
  createCategorySchema,
  type CreateCategory,
} from '@/features/categories/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface CategoryFormDialogProps extends React.ComponentProps<typeof Dialog> {
  category?: Category;
}

export function CategoryFormDialog({
  category,
  onOpenChange,
  ...props
}: Readonly<CategoryFormDialogProps>) {
  const t = useTranslations('CategoryFormDialog');
  const mode = category ? 'edit' : 'create';
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const form = useForm<CreateCategory>({
    resolver: zodResolver(createCategorySchema, {
      error: (issue) => t(`validation.${issue.path?.join('.')}`),
    }),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
    },
  });

  const handleSubmit = async (values: CreateCategory) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(
          category
            ? `/api/categories/${category.id}?locale=${locale}`
            : `/api/categories?locale=${locale}`,
          {
            method: category ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(values),
          },
        );
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t(`${mode}.error`);
          form.setError('root', { message: errorMessage });
          return;
        }
        const savedCategory: Category = await response.json();
        toast.success(t(`${mode}.savedTitle`), {
          description: t(`${mode}.savedDescription`, {
            name: savedCategory.name,
          }),
        });
        onOpenChange?.(false);
        if (!category) form.reset();
        router.refresh();
      } catch (error) {
        console.error('Error saving category:', error);
        form.setError('root', { message: t(`${mode}.error`) });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
            <DialogHeader>
              <DialogTitle>{t(`${mode}.title`)}</DialogTitle>
              <DialogDescription className="sr-only">
                {t(`${mode}.description`)}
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
                    <Spinner className="mr-2" />
                    {t(`${mode}.saving`)}
                  </>
                ) : (
                  <>{t(`${mode}.save`)}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
