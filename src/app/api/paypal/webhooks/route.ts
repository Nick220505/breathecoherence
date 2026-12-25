import { NextRequest, NextResponse } from 'next/server';

import { InvalidWebhookSignatureError } from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { WebhookResponse } from '@/features/payments/types';
import { paypalWebhookSignatureSchema } from '@/features/payments/validators';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * PayPal webhook handler
 * @description Process PayPal webhook events for captures and refunds. Public endpoint, authenticated by the PayPal signature instead of a session.
 * @response WebhookResponse
 * @responseDescription Webhook processing confirmation
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const { success, data } = paypalWebhookSignatureSchema.safeParse(
      Object.fromEntries(request.headers),
    );

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Missing PayPal signature headers' },
        { status: 400 },
      );
    }

    const body = await request.text();
    await paymentService.processPayPalWebhook(body, data);

    return NextResponse.json<WebhookResponse>({ received: true });
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 400 },
      );
    }
    reportError('Error processing PayPal webhook:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error processing PayPal webhook' },
      { status: 500 },
    );
  }
}
