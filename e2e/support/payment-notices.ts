import { createHmac } from 'node:crypto';

import type { APIRequestContext, APIResponse } from '@playwright/test';

import { testCredentials, VALID_PAYPAL_SIGNATURE } from '../services/settings';
import { seedOfLife } from './catalog';

export const checkout = {
  totalCents: 2_332,
  items: [{ id: seedOfLife.id, quantity: 1 }],
  shippingDetails: {
    name: 'Carla Customer',
    email: 'notices@example.com',
    address: '1 Test Street',
    city: 'Miami',
    state: 'Florida',
    zipCode: '33101',
    postalCode: '33101',
  },
};

export function sendStripeNotice(
  request: APIRequestContext,
  type: string,
  object: unknown,
): Promise<APIResponse> {
  const data = JSON.stringify({ id: 'evt_test', type, data: { object } });
  const time = Math.floor(Date.now() / 1_000);
  const signature = createHmac('sha256', testCredentials.STRIPE_WEBHOOK_SECRET)
    .update(`${time}.${data}`)
    .digest('hex');
  return request.post('/api/stripe/webhooks', {
    headers: {
      'Content-Type': 'application/json',
      'stripe-signature': `t=${time},v1=${signature}`,
    },
    data,
  });
}

export function sendPayPalNotice(
  request: APIRequestContext,
  event: unknown,
  signature = VALID_PAYPAL_SIGNATURE,
): Promise<APIResponse> {
  return request.post('/api/paypal/webhooks', {
    headers: {
      'paypal-auth-algo': 'SHA256withRSA',
      'paypal-cert-url': 'https://api.paypal.com/certificate',
      'paypal-transmission-id': 'test',
      'paypal-transmission-sig': signature,
      'paypal-transmission-time': new Date().toISOString(),
    },
    data: event,
  });
}
