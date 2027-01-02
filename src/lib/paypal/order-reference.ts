import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';

const SEPARATOR = '.';

const sign = (orderId: string, paypalOrderId: string): string =>
  createHmac('sha256', process.env.PAYPAL_CLIENT_SECRET ?? '')
    .update(`${orderId}:${paypalOrderId}`)
    .digest('base64url');

/**
 * Builds the `custom_id` that links a PayPal order to one of our orders. The
 * signature covers both ids, so it is only valid for that PayPal order.
 */
export function buildOrderReference(
  orderId: string,
  paypalOrderId: string,
): string {
  return `${orderId}${SEPARATOR}${sign(orderId, paypalOrderId)}`;
}

/** Returns the order id, or `undefined` when our server did not sign it. */
export function readOrderReference(
  reference: string | undefined,
  paypalOrderId: string,
): string | undefined {
  if (!reference) return undefined;

  const separatorIndex = reference.lastIndexOf(SEPARATOR);
  if (separatorIndex < 1) return undefined;

  const orderId = reference.slice(0, separatorIndex);
  const signature = Buffer.from(reference.slice(separatorIndex + 1));
  const expectedSignature = Buffer.from(sign(orderId, paypalOrderId));
  const isSigned =
    signature.length === expectedSignature.length &&
    timingSafeEqual(signature, expectedSignature);
  return isSigned ? orderId : undefined;
}
