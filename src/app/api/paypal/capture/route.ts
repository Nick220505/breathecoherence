import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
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
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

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
    const session = await authService.getSession();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const body = await request.json();
    const { success, data, error } =
      capturePayPalOrderRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const confirmation = await paymentService.capturePayPalOrder(
      data.paypalOrderId,
      { id: session.user.id, role: session.user.role },
      getRequestLocale(request),
    );

    return NextResponse.json<CheckoutConfirmation>(confirmation);
  } catch (error) {
    if (
      error instanceof OrderNotFoundError ||
      error instanceof PaymentOrderNotFoundError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 404 },
      );
    }
    if (error instanceof PaymentAccessDeniedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 403 },
      );
    }
    if (
      error instanceof InsufficientStockError ||
      error instanceof PaymentAmountMismatchError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 409 },
      );
    }
    if (error instanceof PayPalPaymentDeclinedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 402 },
      );
    }
    if (error instanceof PayPalCaptureFailedError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 502 },
      );
    }
    reportError('Error capturing PayPal payment:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error capturing PayPal payment' },
      { status: 500 },
    );
  }
}
