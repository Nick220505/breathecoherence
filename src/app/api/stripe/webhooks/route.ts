import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

import { InvalidWebhookSignatureError } from '@/features/payments/errors';
import { paymentService } from '@/features/payments/service';
import type { WebhookResponse } from '@/features/payments/types';
import { toErrorResponse } from '@/lib/route-errors';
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
    return toErrorResponse(error, {
      title: 'Error processing webhook:',
      message: 'Error processing webhook',
      statuses: { 400: [InvalidWebhookSignatureError] },
    });
  }
}
