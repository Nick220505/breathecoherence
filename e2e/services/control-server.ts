import { createServer } from 'node:http';
import { takeCoverage } from 'node:v8';

import { capturePayPalOrder } from './paypal.ts';
import { SERVICES_PORT } from './settings.ts';
import { state } from './state.ts';

type Action = (id: string) => unknown;

/** What the tests can read or change while the store is running. */
const actions: Record<string, Action> = {
  'GET /emails': () => state.emails,
  'GET /photos': () => [...state.photos.keys()],
  'GET /payment-intents': (id) => state.paymentIntents.get(id),
  'POST /pay-with-card': (id) => {
    const paymentIntent = state.paymentIntents.get(id);
    if (!paymentIntent) return undefined;

    paymentIntent.status = 'succeeded';
    paymentIntent.amount_received = paymentIntent.amount;
    return paymentIntent;
  },
  'POST /approve-paypal-order': (id) => {
    const order = state.paypalOrders.get(id);
    if (order) order.status = 'APPROVED';
    return order;
  },
  'POST /pay-with-paypal': (id) => {
    const order = state.paypalOrders.get(id);
    return order && capturePayPalOrder(order);
  },
  'POST /save-coverage': () => {
    takeCoverage();
    return { saved: true };
  },
};

export function startControlServer(): void {
  createServer((request, response) => {
    const [, action, id = ''] = (request.url ?? '').split('/');
    const result = actions[`${request.method} /${action}`]?.(
      decodeURIComponent(id),
    );
    response.writeHead(result === undefined ? 404 : 200, {
      'Content-Type': 'application/json',
    });
    response.end(JSON.stringify(result ?? null));
  })
    .listen(SERVICES_PORT, '127.0.0.1')
    .unref();
}
