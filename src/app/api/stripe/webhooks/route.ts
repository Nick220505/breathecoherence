import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { InvalidWebhookSignatureError } from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { WebhookResponse } from '@/features/payments/types';
import { reportError } from '@/lib/error-alerts';
import type { ErrorResponse } from '@/lib/types';

/**
 * Stripe webhook handler
 * @description Process Stripe webhook events for payment intents. Public endpoint, authenticated by the Stripe signature instead of a session.
 * @response WebhookResponse
 * @responseDescription Webhook processing confirmation
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const headersList = await headers();
    const signature = headersList.get('stripe-signature');

    if (!signature) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Missing stripe-signature header' },
        { status: 400 },
      );
    }

    await paymentService.processWebhook(body, signature);

    return NextResponse.json<WebhookResponse>({ received: true });
  } catch (error) {
    if (error instanceof InvalidWebhookSignatureError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 400 },
      );
    }
    reportError('Error processing webhook:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error processing webhook' },
      { status: 500 },
    );
  }
}
