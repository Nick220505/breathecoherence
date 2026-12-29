'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import type { ControlledDialogProps } from '@/components/controlled-dialog-props';
import { FormError } from '@/components/form-error';
import { PasswordConfirmationDialog } from '@/components/password-confirmation-dialog';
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
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { usePasswordConfirmation } from '@/components/use-password-confirmation';
import { isPaidWithoutStock } from '@/features/orders/payment-state';
import { getNextOrderStatuses } from '@/features/orders/status-transitions';
import type {
  OrderWithItemsAndProducts,
  OrderWithUser,
} from '@/features/orders/types';
import {
  orderStatusUpdateSchema,
  type OrderStatusUpdate,
} from '@/features/orders/validators';
import { useRouter } from '@/i18n/navigation';
import type { ErrorResponse } from '@/lib/types';

interface UpdateOrderStatusDialogProps extends ControlledDialogProps {
  order: OrderWithUser;
}

export function UpdateOrderStatusDialog({
  order,
  onOpenChange,
  ...props
}: Readonly<UpdateOrderStatusDialogProps>) {
  const t = useTranslations('UpdateOrderStatusDialog');
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const { fetchConfirmed, passwordDialog } = usePasswordConfirmation();

  const form = useForm<OrderStatusUpdate>({
    resolver: zodResolver(orderStatusUpdateSchema),
  });
  const selectedStatus = useWatch({ control: form.control, name: 'status' });

  const handleSubmit = async (values: OrderStatusUpdate) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetchConfirmed(`/api/orders/${order.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        });
        if (!response.ok) {
          const { errorCode }: ErrorResponse = await response.json();
          const errorMessage =
            errorCode && t.has(errorCode) ? t(errorCode) : t('error');
          if (errorCode === 'OrderStatusTransitionError') {
            form.resetField('status');
          }
          if (response.status === 409) router.refresh();
          form.setError('root', { message: errorMessage });
          return;
        }
        const updatedOrder: OrderWithItemsAndProducts = await response.json();
        toast.success(t('updatedTitle'), {
          description: t('updatedDescription', { id: updatedOrder.id }),
        });
        startTransition(() => {
          router.refresh();
          onOpenChange?.(false);
        });
        window.dispatchEvent(new Event('notifications:refresh'));
      } catch (error) {
        console.error('Error updating order status:', error);
        form.setError('root', { message: t('error') });
      }
    });
  };

  const handleOpenChange = (open: boolean) => {
    if (!isPending) onOpenChange?.(open);
  };

  const getPaymentWarning = () => {
    if (isPaidWithoutStock(order)) return t('paidWithoutStockWarning');
    if (order.status === 'PENDING') {
      return order.paymentMethod === 'PHYSICAL'
        ? t('reservedWarning')
        : t('unconfirmedPaymentWarning');
    }
    if (order.status === 'PAID' && !order.paymentMethod) {
      return t('unrecordedPaymentWarning');
    }
    return null;
  };

  const paymentWarning = getPaymentWarning();
  const nextStatuses = getNextOrderStatuses(order).map((status) => ({
    value: status,
    label: t(`status.${status.toLowerCase()}`),
  }));
  const hasReturns =
    order.returnedUnits > 0 ||
    order.exchangedUnits > 0 ||
    order.hasOpenReturnRequest;

  return (
    <Dialog onOpenChange={handleOpenChange} {...props}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            {t('description', { id: order.id })}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(handleSubmit)}>
          <div className="space-y-4">
            {paymentWarning && (
              <Alert>
                <AlertCircle />
                <AlertDescription>{paymentWarning}</AlertDescription>
              </Alert>
            )}
            {order.status === 'PAID' && hasReturns && (
              <Alert>
                <AlertCircle />
                <AlertDescription>{t('returnsWarning')}</AlertDescription>
              </Alert>
            )}

            <Controller
              control={form.control}
              name="status"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="order-status">
                    {t('statusLabel')}
                  </FieldLabel>
                  <Select
                    items={nextStatuses}
                    name={field.name}
                    value={field.value ?? null}
                    onValueChange={field.onChange}
                    disabled={nextStatuses.length === 0}
                  >
                    <SelectTrigger
                      id="order-status"
                      ref={field.ref}
                      onBlur={field.onBlur}
                      aria-invalid={fieldState.invalid}
                      aria-describedby={
                        fieldState.invalid ? 'order-status-error' : undefined
                      }
                    >
                      <SelectValue placeholder={t('statusPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {nextStatuses.map(({ value, label }) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldError
                    id="order-status-error"
                    errors={[fieldState.error]}
                  />
                </Field>
              )}
            />

            <FormError message={form.formState.errors.root?.message} />

            <DialogFooter>
              <DialogClose
                render={
                  <Button
                    variant="outline"
                    type="button"
                    disabled={isPending}
                  />
                }
              >
                {t('cancel')}
              </DialogClose>
              <Button type="submit" disabled={isPending || !selectedStatus}>
                {isPending ? (
                  <>
                    <Spinner />
                    {t('updating')}
                  </>
                ) : (
                  t('update')
                )}
              </Button>
            </DialogFooter>
          </div>
        </form>
        <PasswordConfirmationDialog {...passwordDialog} />
      </DialogContent>
    </Dialog>
  );
}
