import { useTranslations } from 'next-intl';

import type { PaymentMethod } from '@/features/orders/schema';

interface PaymentMethodLabelProps {
  paymentMethod: PaymentMethod | null;
}

export function PaymentMethodLabel({
  paymentMethod,
}: Readonly<PaymentMethodLabelProps>) {
  const t = useTranslations('PaymentMethodLabel');

  if (!paymentMethod) {
    return <span className="text-muted-foreground">{t('notRecorded')}</span>;
  }

  return <span>{t(`method.${paymentMethod.toLowerCase()}`)}</span>;
}
