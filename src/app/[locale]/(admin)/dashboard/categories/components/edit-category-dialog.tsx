'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Info, Loader2, Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useAction } from 'next-safe-action/hooks';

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
import { RECORD_NOT_FOUND, UNIQUE_CONSTRAINT_VIOLATION } from '@/lib/errors';
import { updateCategory } from '@/features/category/actions';
import { CATEGORY_HAS_PRODUCTS } from '@/features/category/errors';
import {
  updateCategorySchema,
  type Category,
  type UpdateCategory,
} from '@/features/category/validators';

interface EditCategoryDialogProps extends React.ComponentProps<typeof Dialog> {
  category: Category;
}

export function EditCategoryDialog({
  category,
  onOpenChange,
  ...props
}: Readonly<EditCategoryDialogProps>) {
  const t = useTranslations('EditCategoryDialog');

  const { execute, isExecuting } = useAction(updateCategory, {
    onSuccess: ({ data: { name } }) => {
      form.clearErrors();
      toast.success(t('updated_title'), {
        description: t('updated_description', { name }),
      });
      onOpenChange?.(false);
    },
    onError: ({ error: { serverError } }) => {
      form.setError('root.serverError', {
        message:
          {
            [RECORD_NOT_FOUND]: t('error.record_not_found'),
            [UNIQUE_CONSTRAINT_VIOLATION]: t('error.unique_constraint'),
            [CATEGORY_HAS_PRODUCTS]: t('error.category_has_products'),
          }[serverError ?? ''] ?? t('error.generic'),
      });
    },
  });

  const form = useForm<UpdateCategory>({
    resolver: zodResolver(updateCategorySchema, {
      error: (issue) => {
        const path = issue.path?.join('.') ?? '';

        if (path === 'name' && issue.code === 'too_small') {
          return t('validation.name_min');
        }
        if (path === 'description' && issue.code === 'too_small') {
          return t('validation.description_min');
        }
      },
    }),
    defaultValues: {
      id: category.id,
      name: category.name,
      description: category.description ?? '',
    },
  });

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(execute)}>
            <DialogHeader>
              <DialogTitle>{t('edit_category')}</DialogTitle>
              <DialogDescription className="sr-only">
                {t('edit_form_description')}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              {/* Hidden id field */}
              <FormField
                control={form.control}
                name="id"
                render={({ field }) => (
                  <FormControl>
                    <Input type="hidden" {...field} />
                  </FormControl>
                )}
              />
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

              {form.formState.errors.root?.serverError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {form.formState.errors.root.serverError.message}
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
              <Button type="submit" disabled={isExecuting}>
                {isExecuting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
