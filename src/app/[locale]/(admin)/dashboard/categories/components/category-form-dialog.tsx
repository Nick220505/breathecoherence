'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info, Tags } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { Category } from '@/features/categories/schema';
import {
  categorySchema,
  type CategoryInput,
} from '@/features/categories/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface CategoryFormDialogProps extends ControlledDialogProps {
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

  const form = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema, {
      error: (issue) => t(`validation.${issue.path?.join('.')}`),
    }),
    defaultValues: {
      name: category?.name ?? '',
      description: category?.description ?? '',
    },
  });

  const handleSubmit = async (values: CategoryInput) => {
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
          form.setError(
            errorCode === 'CategoryNameAlreadyExistsError' ? 'name' : 'root',
            { message: errorMessage },
            { shouldFocus: true },
          );
          return;
        }
        const savedCategory: Category = await response.json();
        toast.success(t(`${mode}.savedTitle`), {
          description: t(`${mode}.savedDescription`, {
            name: savedCategory.name,
          }),
        });
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
          if (!category) form.reset();
        });
      } catch (error) {
        console.error('Error saving category:', error);
        form.setError('root', { message: t(`${mode}.error`) });
      }
    });
  };

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent>
        <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          <DialogHeader>
            <DialogTitle>{t(`${mode}.title`)}</DialogTitle>
            <DialogDescription className="sr-only">
              {t(`${mode}.description`)}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <TextField
              control={form.control}
              name="name"
              label={t('name')}
              icon={Tags}
              placeholder={t('placeholder.name')}
            />

            <Controller
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="category-description">
                    <Info className="size-4" />
                    {t('description')}
                  </FieldLabel>
                  <Textarea
                    {...field}
                    id="category-description"
                    placeholder={t('placeholder.description')}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid
                        ? 'category-description-error'
                        : undefined
                    }
                  />
                  <FieldError
                    id="category-description-error"
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />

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
                  {t(`${mode}.saving`)}
                </>
              ) : (
                t(`${mode}.save`)
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
