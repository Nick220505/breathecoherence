'use client';

import { useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { FormError } from '@/components/form-error';
import { OrderItemName } from '@/components/order-item-name';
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
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import type { ReturnableItem } from '@/features/orders/types';
import {
  type CreateReturnRequest,
  type ReturnRequestForm,
  type ReturnRequestFormInput,
  returnRequestFormSchema,
} from '@/features/orders/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface RequestReturnButtonProps {
  orderId: string;
  returnableItems: ReturnableItem[];
}

export function RequestReturnButton({
  orderId,
  returnableItems,
}: Readonly<RequestReturnButtonProps>) {
  const t = useTranslations('RequestReturnButton');
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const form = useForm<ReturnRequestFormInput, unknown, ReturnRequestForm>({
    resolver: zodResolver(returnRequestFormSchema, {
      error: (issue) => {
        const [field, , itemField] = issue.path ?? [];

        if (field === 'reason') return t('validation.reasonLength');
        if (itemField === 'quantity') return t('validation.quantity');
        if (field === 'items') return t('validation.items');
      },
    }),
    defaultValues: {
      type: 'RETURN',
      reason: '',
      items: returnableItems.map(({ orderItemId, availableQuantity }) => ({
        orderItemId,
        availableQuantity,
        quantity: 0,
      })),
    },
  });
  const itemsError = form.formState.errors.items?.root?.message;

  const handleSubmit = ({ type, reason, items }: ReturnRequestForm) => {
    form.clearErrors('root');
    const requestBody: CreateReturnRequest = {
      type,
      reason,
      items: items
        .filter((item) => item.quantity > 0)
        .map(({ orderItemId, quantity }) => ({ orderItemId, quantity })),
    };
    startTransition(async () => {
      try {
        const response = await fetch(`/api/orders/${orderId}/return-requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t('error');
          form.setError('root', { message: errorMessage });
          return;
        }

        toast.success(t('requestedTitle'));
        startTransition(() => {
          router.refresh();
          setIsOpen(false);
          form.reset();
        });
      } catch (error) {
        console.error('Error requesting return:', error);
        form.setError('root', { message: t('error') });
      }
    });
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) {
          form.clearErrors('root');
          form.reset();
        }
      }}
    >
      <Button variant="outline" onClick={() => setIsOpen(true)}>
        <RotateCcw className="h-4 w-4" />
        {t('request')}
      </Button>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { orderId: orderId.slice(0, 8) })}
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={form.handleSubmit(handleSubmit)}>
          <div className="space-y-4">
            <Controller
              control={form.control}
              name="type"
              render={({ field }) => (
                <FieldSet>
                  <FieldLegend id="return-type" variant="label">
                    {t('type.label')}
                  </FieldLegend>
                  <RadioGroup
                    inputRef={field.ref}
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                    aria-labelledby="return-type"
                    aria-describedby="return-type-hint"
                  >
                    <Field orientation="horizontal">
                      <RadioGroupItem value="RETURN" id="return-type-return" />
                      <FieldLabel htmlFor="return-type-return">
                        {t('type.return')}
                      </FieldLabel>
                    </Field>
                    <Field orientation="horizontal">
                      <RadioGroupItem
                        value="EXCHANGE"
                        id="return-type-exchange"
                      />
                      <FieldLabel htmlFor="return-type-exchange">
                        {t('type.exchange')}
                      </FieldLabel>
                    </Field>
                  </RadioGroup>
                  <FieldDescription id="return-type-hint">
                    {field.value === 'EXCHANGE'
                      ? t('type.exchangeDescription')
                      : t('type.returnDescription')}
                  </FieldDescription>
                </FieldSet>
              )}
            />

            {returnableItems.map((item, index) => (
              <Controller
                key={item.orderItemId}
                control={form.control}
                name={`items.${index}.quantity`}
                render={({ field, fieldState }) => {
                  const id = `return-units-${item.orderItemId}`;

                  return (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={id} className="block">
                        {t.rich('units', {
                          item: () => <OrderItemName item={item} />,
                        })}
                      </FieldLabel>
                      <Input
                        {...field}
                        id={id}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={item.availableQuantity}
                        onChange={(event) => {
                          field.onChange(event);
                          if (form.formState.isSubmitted)
                            void form.trigger('items');
                        }}
                        aria-invalid={fieldState.invalid}
                        aria-describedby={
                          fieldState.invalid
                            ? `${id}-hint ${id}-error`
                            : `${id}-hint`
                        }
                      />
                      <FieldDescription id={`${id}-hint`}>
                        {t('availableUnits', {
                          quantity: item.availableQuantity,
                        })}
                      </FieldDescription>
                      <FieldError
                        id={`${id}-error`}
                        errors={[fieldState.error]}
                      />
                    </Field>
                  );
                }}
              />
            ))}
            <FieldError>{itemsError}</FieldError>

            <Controller
              control={form.control}
              name="reason"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="return-reason">{t('reason')}</FieldLabel>
                  <Textarea
                    {...field}
                    id="return-reason"
                    placeholder={t('reasonPlaceholder')}
                    maxLength={1000}
                    rows={4}
                    aria-invalid={fieldState.invalid}
                    aria-describedby={
                      fieldState.invalid ? 'return-reason-error' : undefined
                    }
                  />
                  <FieldError
                    id="return-reason-error"
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />

            <FormError message={form.formState.errors.root?.message} />

            <DialogFooter>
              <DialogClose render={<Button variant="outline" type="button" />}>
                {t('cancel')}
              </DialogClose>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Spinner />
                    {t('submitting')}
                  </>
                ) : (
                  t('submit')
                )}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
