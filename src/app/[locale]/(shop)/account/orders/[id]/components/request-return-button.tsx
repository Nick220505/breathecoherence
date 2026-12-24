'use client';

import { useId, useState, useTransition } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { OrderItemName } from '@/components/order-item-name';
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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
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
  const returnId = useId();
  const exchangeId = useId();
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

        setIsOpen(false);
        form.reset();
        toast.success(t('requestedTitle'));
        router.refresh();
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
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('type.label')}</FormLabel>
                    <FormControl>
                      <RadioGroup
                        aria-label={t('type.label')}
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="RETURN" id={returnId} />
                          <Label htmlFor={returnId}>{t('type.return')}</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="EXCHANGE" id={exchangeId} />
                          <Label htmlFor={exchangeId}>
                            {t('type.exchange')}
                          </Label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormDescription>
                      {field.value === 'EXCHANGE'
                        ? t('type.exchangeDescription')
                        : t('type.returnDescription')}
                    </FormDescription>
                  </FormItem>
                )}
              />

              {returnableItems.map((item, index) => (
                <FormField
                  key={item.orderItemId}
                  control={form.control}
                  name={`items.${index}.quantity`}
                  render={({ field: { value, ...field } }) => (
                    <FormItem>
                      <FormLabel className="block">
                        {t.rich('units', {
                          item: () => <OrderItemName item={item} />,
                        })}
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={item.availableQuantity}
                          value={value}
                          onChange={(event) => {
                            field.onChange(event);
                            if (form.formState.isSubmitted)
                              void form.trigger('items');
                          }}
                        />
                      </FormControl>
                      <FormDescription>
                        {t('availableUnits', {
                          quantity: item.availableQuantity,
                        })}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
              {itemsError && (
                <p className="text-destructive text-sm">{itemsError}</p>
              )}

              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('reason')}</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        placeholder={t('reasonPlaceholder')}
                        maxLength={1000}
                        rows={4}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {form.formState.errors.root && (
                <Alert variant="destructive">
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
                  {isPending ? t('submitting') : t('submit')}
                </Button>
              </DialogFooter>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
