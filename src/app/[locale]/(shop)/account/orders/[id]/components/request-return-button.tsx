'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import type { ReturnRequestStatus } from '@/features/orders/schema';
import {
  createReturnRequestSchema,
  type CreateReturnRequest,
} from '@/features/orders/validators';
import type { ErrorResponse } from '@/lib/types';

interface RequestReturnButtonProps {
  orderId: string;
  orderStatus: 'PENDING' | 'PAID' | 'SHIPPED' | 'RETURNED';
  requestStatus: ReturnRequestStatus | null;
}

export function RequestReturnButton({
  orderId,
  orderStatus,
  requestStatus: initialRequestStatus,
}: Readonly<RequestReturnButtonProps>) {
  const t = useTranslations('RequestReturnButton');
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [requestStatus, setRequestStatus] = useState(initialRequestStatus);
  const form = useForm<CreateReturnRequest>({
    resolver: zodResolver(createReturnRequestSchema),
    defaultValues: { reason: '' },
  });

  const canRequest =
    (orderStatus === 'PAID' || orderStatus === 'SHIPPED') && !requestStatus;

  const handleSubmit = (values: CreateReturnRequest) => {
    form.clearErrors('root');
    startTransition(async () => {
      try {
        const response = await fetch(`/api/orders/${orderId}/return-requests`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(values),
        });

        if (!response.ok) {
          const errorResponse: ErrorResponse = await response.json();
          if (errorResponse.errorCode && t.has(errorResponse.errorCode)) {
            throw new Error(t(errorResponse.errorCode));
          }
          throw new Error(t('error'));
        }

        const createdRequest: { status: ReturnRequestStatus } =
          await response.json();
        setRequestStatus(createdRequest.status);
        setIsOpen(false);
        form.reset();
        toast.success(t('requestedTitle'));
      } catch (error) {
        form.setError('root', {
          message: error instanceof Error ? error.message : t('error'),
        });
      }
    });
  };

  if (!canRequest) {
    if (!requestStatus) return null;

    return (
      <p className="text-muted-foreground text-sm">
        {t('statusLabel')}: {t(`status.${requestStatus.toLowerCase()}`)}
      </p>
    );
  }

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
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description', { orderId })}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-4">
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
