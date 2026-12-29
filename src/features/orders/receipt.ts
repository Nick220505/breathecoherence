import { calculateSubtotal } from '@/lib/money';

import type { OrderReceipt, ReceiptOrder } from './types';

export function getOrderReceipt({
  id,
  status,
  totalCents,
  confirmationEmailSentAt,
  items,
}: ReceiptOrder): OrderReceipt {
  const subtotalCents = calculateSubtotal(items);

  return {
    orderId: id,
    status,
    subtotalCents,
    taxCents: totalCents - subtotalCents,
    totalCents,
    isConfirmationEmailSent: confirmationEmailSentAt !== null,
  };
}
