'use client';

import { useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Loader2, Package } from 'lucide-react';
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
    defaultValues: {
      status:
        order.status === 'RETURNED' || order.status === 'PENDING'
          ? 'PAID'
          : order.status,
    },
  });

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
          if (errorCode && t.has(errorCode)) {
            throw new Error(t(errorCode));
          }
          throw new Error(t('error'));
        }
        const updatedOrder: OrderWithItemsAndProducts = await response.json();
        toast.success(t('updatedTitle'), {
          description: t('updatedDescription', { id: updatedOrder.id }),
        });
        onOpenChange?.(false);
        router.refresh();
      } catch (error) {
        form.setError('root', {
          message: error instanceof Error ? error.message : t('error'),
        });
      }
    });
  };

  const statusOptions = [
    { value: 'PAID', label: t('status.paid') },
    { value: 'SHIPPED', label: t('status.shipped') },
    { value: 'RETURNED', label: t('status.returned') },
  ] as const;

  return (
    <Dialog onOpenChange={onOpenChange} {...props}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('description', { id: order.id })}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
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
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={t('statusPlaceholder')} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {statusOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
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
                  <Button variant="outline" type="button">
                    {t('cancel')}
                  </Button>
                </DialogClose>
                <Button type="submit" disabled={isPending}>
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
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
