import { headers } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

import {
  handlePaymentIntentFailed,
  handlePaymentIntentSucceeded,
} from './stripe-handlers';
import type { ErrorResponse } from '@/lib/types';

interface WebhookResponse {
  received: boolean;
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;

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

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';
      console.error('Webhook signature verification failed:', errorMessage);
      return NextResponse.json<ErrorResponse>(
        { error: 'Webhook signature verification failed' },
        { status: 400 },
      );
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentIntentSucceeded(event.data.object);
        break;
      case 'payment_intent.payment_failed':
        await handlePaymentIntentFailed(event.data.object);
        break;
      default:
        break;
    }

    return NextResponse.json<WebhookResponse>({ received: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Error processing webhook' },
      { status: 500 },
    );
  }
}
