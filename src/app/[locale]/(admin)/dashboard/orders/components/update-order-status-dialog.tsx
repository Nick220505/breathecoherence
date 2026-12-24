'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Package } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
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

interface UpdateOrderStatusDialogProps extends React.ComponentProps<
  typeof Dialog
> {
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

  const form = useForm<OrderStatusUpdate>({
    resolver: zodResolver(orderStatusUpdateSchema),
  });
  const selectedStatus = useWatch({ control: form.control, name: 'status' });

  const handleSubmit = async (values: OrderStatusUpdate) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(`/api/orders/${order.id}`, {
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
        onOpenChange?.(false);
        window.dispatchEvent(new Event('notifications:refresh'));
        router.refresh();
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
  const nextStatuses = getNextOrderStatuses(order);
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
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              {paymentWarning && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{paymentWarning}</AlertDescription>
                </Alert>
              )}
              {order.status === 'PAID' && hasReturns && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{t('returnsWarning')}</AlertDescription>
                </Alert>
              )}

              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      {t('statusLabel')}
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value ?? ''}
                      disabled={nextStatuses.length === 0}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('statusPlaceholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {nextStatuses.map((status) => (
                          <SelectItem key={status} value={status}>
                            {t(`status.${status.toLowerCase()}`)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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

              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" type="button" disabled={isPending}>
                    {t('cancel')}
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={isPending || !selectedStatus}>
                  {isPending ? (
                    <>
                      <Spinner className="mr-2" />
                      {t('updating')}
                    </>
                  ) : (
                    t('update')
                  )}
                </Button>
              </DialogFooter>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
