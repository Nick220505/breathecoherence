import { NextRequest, NextResponse } from 'next/server';

import { requireUser } from '@/features/auth/request-user';
import type { CheckoutConfirmation } from '@/features/checkout/types';
import { OrderNotFoundError } from '@/features/orders/errors';
import {
  PaymentAccessDeniedError,
  PaymentAmountMismatchError,
  PaymentOrderNotFoundError,
  PayPalCaptureFailedError,
  PayPalPaymentDeclinedError,
} from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import { capturePayPalOrderRequestSchema } from '@/features/payments/validators';
import { InsufficientStockError } from '@/features/products/errors';
import { getRequestLocale } from '@/lib/locale';
import { readBody, toErrorResponse } from '@/lib/route-errors';

/**
 * Capture PayPal order
 * @description Capture an approved PayPal order and mark the linked order as paid. Accepts an optional `locale` query parameter (`en` or `es`) for the confirmation email.
 * @body CapturePayPalOrderRequest
 * @response CheckoutConfirmation
 * @responseDescription Order confirmation after the capture
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireUser();

    const data = await readBody(request, capturePayPalOrderRequestSchema);

    const confirmation = await paymentService.capturePayPalOrder(
      data.paypalOrderId,
      { id: user.id, role: user.role },
      getRequestLocale(request),
    );

    return NextResponse.json<CheckoutConfirmation>(confirmation);
  } catch (error) {
    return toErrorResponse(error, {
      title: 'Error capturing PayPal payment:',
      message: 'Error capturing PayPal payment',
      statuses: {
        402: [PayPalPaymentDeclinedError],
        403: [PaymentAccessDeniedError],
        404: [OrderNotFoundError, PaymentOrderNotFoundError],
        409: [InsufficientStockError, PaymentAmountMismatchError],
        502: [PayPalCaptureFailedError],
      },
    });
  }
}
