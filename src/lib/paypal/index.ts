import 'server-only';

import { centsToDecimalString, toCents } from '@/lib/money';

import {
  ACCESS_TOKEN_EXPIRY_BUFFER_SECONDS,
  DECLINED_CAPTURE_STATUSES,
  PAYPAL_COUNTRY_CODE,
  PAYPAL_CURRENCY,
  REQUEST_TIMEOUT_MS,
} from './constants';
import { PAYPAL_API_BASE } from './environment';
import { PayPalApiError } from './errors';
import { buildOrderReference, readOrderReference } from './order-reference';
import type {
  PayPalOrder,
  PayPalOrderInput,
  PayPalRefund,
  PayPalRefundInput,
  PayPalWebhookInput,
} from './types';
import {
  accessTokenSchema,
  apiErrorResponseSchema,
  createdOrderSchema,
  orderSchema,
  refundSchema,
  webhookVerificationSchema,
} from './validators';

if (!process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID) {
  throw new Error('Missing NEXT_PUBLIC_PAYPAL_CLIENT_ID environment variable');
}
if (!process.env.PAYPAL_CLIENT_SECRET) {
  throw new Error('Missing PAYPAL_CLIENT_SECRET environment variable');
}

let cachedAccessToken: { token: string; expiresAt: number } | undefined;

const requestAccessToken = async (): Promise<string> => {
  const credentials = Buffer.from(
    `${process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`,
  ).toString('base64');

  let response: Response;
  try {
    response = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new PayPalApiError(
      `Failed to reach PayPal OAuth endpoint: ${String(error)}`,
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await response.json();
  } catch (error) {
    throw new PayPalApiError(
      `PayPal OAuth response is not valid JSON: ${String(error)}`,
    );
  }

  const { success, data: tokenData } = accessTokenSchema.safeParse(parsedBody);
  if (!success || !response.ok) {
    throw new PayPalApiError(
      `Failed to obtain a PayPal access token (status ${response.status})`,
    );
  }

  cachedAccessToken = {
    token: tokenData.access_token,
    expiresAt:
      Date.now() +
      (tokenData.expires_in - ACCESS_TOKEN_EXPIRY_BUFFER_SECONDS) * 1000,
  };
  return tokenData.access_token;
};

const getAccessToken = async (): Promise<string> => {
  if (cachedAccessToken && Date.now() < cachedAccessToken.expiresAt) {
    return cachedAccessToken.token;
  }
  return requestAccessToken();
};

const buildApiErrorMessage = (status: number, parsedBody: unknown): string => {
  const { success, data } = apiErrorResponseSchema.safeParse(parsedBody);
  if (success && data.message) {
    return `PayPal API error (status ${status}): ${data.message}`;
  }
  if (success && data.error_description) {
    return `PayPal API error (status ${status}): ${data.error_description}`;
  }
  return `PayPal API error with status ${status}`;
};

const paypalRequest = async ({
  path,
  method,
  body,
  paypalRequestId,
}: {
  path: string;
  method: 'GET' | 'POST' | 'PATCH';
  body: string;
  paypalRequestId?: string;
}): Promise<unknown> => {
  const accessToken = await getAccessToken();

  let response: Response;
  let responseText: string;
  try {
    response = await fetch(`${PAYPAL_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...(paypalRequestId
          ? {
              'PayPal-Request-Id': paypalRequestId,
              Prefer: 'return=representation',
            }
          : {}),
      },
      body: method === 'GET' ? undefined : body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    responseText = await response.text();
  } catch (error) {
    throw new PayPalApiError(
      `Failed to reach the PayPal API: ${String(error)}`,
    );
  }

  let parsedBody: unknown = {};
  if (responseText) {
    try {
      parsedBody = JSON.parse(responseText);
    } catch (error) {
      throw new PayPalApiError(
        `PayPal API response is not valid JSON: ${String(error)}`,
      );
    }
  }

  if (!response.ok) {
    const { data: errorResponse } =
      apiErrorResponseSchema.safeParse(parsedBody);
    throw new PayPalApiError(
      buildApiErrorMessage(response.status, parsedBody),
      {
        status: response.status,
        issue: errorResponse?.details?.[0]?.issue,
        reason: errorResponse?.details?.[0]?.description,
      },
    );
  }
  return parsedBody;
};

const toPayPalAmount = (cents: number) => ({
  currency_code: PAYPAL_CURRENCY,
  value: centsToDecimalString(cents),
});

const buildOrderPayload = (input: PayPalOrderInput): string => {
  return JSON.stringify({
    intent: 'CAPTURE',
    purchase_units: [
      {
        amount: {
          ...toPayPalAmount(input.amountCents),
          breakdown: {
            item_total: toPayPalAmount(input.subtotalCents),
            tax_total: toPayPalAmount(input.taxCents),
          },
        },
        items: input.items.map(({ name, quantity, priceCents }) => ({
          name,
          quantity: String(quantity),
          unit_amount: toPayPalAmount(priceCents),
        })),
        shipping: {
          name: { full_name: input.customerName },
          address: {
            address_line_1: input.customerAddress,
            admin_area_1: input.customerState,
            admin_area_2: input.customerCity,
            postal_code: input.customerZipCode,
            country_code: PAYPAL_COUNTRY_CODE,
          },
        },
        custom_id: input.orderId,
        invoice_id: input.orderId,
      },
    ],
    payment_source: {
      paypal: {
        email_address: input.customerEmail,
        experience_context: {
          shipping_preference: 'SET_PROVIDED_ADDRESS',
          user_action: 'PAY_NOW',
        },
      },
    },
  });
};

const parseOrder = (orderData: unknown): PayPalOrder => {
  const { success, data: order } = orderSchema.safeParse(orderData);
  if (!success) {
    throw new PayPalApiError('Unexpected PayPal order response shape');
  }

  const payer = order.payer;
  const payerAddress = payer?.address;
  const payerAddressLine = payerAddress?.address_line_1;
  const payerState = payerAddress?.admin_area_1;
  const payerCity = payerAddress?.admin_area_2;
  const payerPostalCode = payerAddress?.postal_code;
  const payerAddressComplete =
    payerAddressLine && payerState && payerCity && payerPostalCode
      ? {
          address: payerAddressLine,
          city: payerCity,
          state: payerState,
          zipCode: payerPostalCode,
        }
      : undefined;

  const [purchaseUnit] = order.purchase_units;
  const capture = purchaseUnit.payments?.captures?.[0];
  const parsedOrder: PayPalOrder = {
    id: order.id,
    status: order.status,
    orderId: readOrderReference(purchaseUnit.custom_id, order.id),
    amountCents: purchaseUnit.amount
      ? toCents(Number(purchaseUnit.amount.value))
      : undefined,
    currency: purchaseUnit.amount?.currency_code,
    capture: capture && {
      id: capture.id,
      status: capture.status,
      isDeclined:
        capture.status !== undefined &&
        DECLINED_CAPTURE_STATUSES.includes(capture.status),
      amountCents: toCents(capture.amount.value),
    },
    payerEmail: payer?.email_address,
    payerName: payer?.name?.given_name ?? payer?.email_address,
    payerAddress: payerAddressComplete,
  };
  return parsedOrder;
};

const buildWebhookVerification = ({
  webhookId,
  body,
  authAlgorithm,
  certificateUrl,
  transmissionId,
  transmissionSignature,
  transmissionTime,
}: PayPalWebhookInput): string => {
  const signature = JSON.stringify({
    auth_algo: authAlgorithm,
    cert_url: certificateUrl,
    transmission_id: transmissionId,
    transmission_sig: transmissionSignature,
    transmission_time: transmissionTime,
    webhook_id: webhookId,
  });
  return `${signature.slice(0, -1)},"webhook_event":${body}}`;
};

const isJson = (text: string): boolean => {
  try {
    JSON.parse(text);
    return true;
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    throw error;
  }
};

const parseRefund = (refundData: unknown): PayPalRefund => {
  const { success, data: refund } = refundSchema.safeParse(refundData);
  if (!success) {
    throw new PayPalApiError('Unexpected PayPal refund response shape');
  }

  return {
    id: refund.id,
    status: refund.status,
    amountCents: refund.amount && toCents(refund.amount.value),
    customId: refund.custom_id,
  };
};

export const paypal = {
  async createOrder(input: PayPalOrderInput): Promise<string> {
    const createdOrder = await paypalRequest({
      path: '/v2/checkout/orders',
      method: 'POST',
      body: buildOrderPayload(input),
      paypalRequestId: `checkout-paypal-${input.orderId}`,
    });

    const { success, data: order } = createdOrderSchema.safeParse(createdOrder);
    if (!success) {
      throw new PayPalApiError('Unexpected PayPal create order response shape');
    }

    await paypalRequest({
      path: `/v2/checkout/orders/${order.id}`,
      method: 'PATCH',
      body: JSON.stringify([
        {
          op: 'replace',
          path: "/purchase_units/@reference_id=='default'/custom_id",
          value: buildOrderReference(input.orderId, order.id),
        },
      ]),
    });
    return order.id;
  },

  async getOrder(orderId: string): Promise<PayPalOrder> {
    const orderData = await paypalRequest({
      path: `/v2/checkout/orders/${orderId}`,
      method: 'GET',
      body: '',
    });
    return parseOrder(orderData);
  },

  async captureOrder(
    orderId: string,
    paypalRequestId: string,
  ): Promise<PayPalOrder> {
    const capturedOrder = await paypalRequest({
      path: `/v2/checkout/orders/${orderId}/capture`,
      method: 'POST',
      body: '{}',
      paypalRequestId,
    });
    return parseOrder(capturedOrder);
  },

  async getRefund(refundId: string): Promise<PayPalRefund> {
    const refundData = await paypalRequest({
      path: `/v2/payments/refunds/${refundId}`,
      method: 'GET',
      body: '',
    });
    return parseRefund(refundData);
  },

  async refundCapture({
    captureId,
    amountCents,
    refundId,
    paypalRequestId,
  }: PayPalRefundInput): Promise<PayPalRefund> {
    const refundData = await paypalRequest({
      path: `/v2/payments/captures/${captureId}/refund`,
      method: 'POST',
      body: JSON.stringify({
        amount: toPayPalAmount(amountCents),
        custom_id: refundId,
      }),
      paypalRequestId,
    });
    return parseRefund(refundData);
  },

  async isWebhookAuthentic(input: PayPalWebhookInput): Promise<boolean> {
    if (!isJson(input.body)) return false;

    const verification = await paypalRequest({
      path: '/v1/notifications/verify-webhook-signature',
      method: 'POST',
      body: buildWebhookVerification(input),
    });

    const { success, data } = webhookVerificationSchema.safeParse(verification);
    if (!success) {
      throw new PayPalApiError(
        'Unexpected PayPal webhook verification response shape',
      );
    }
    return data.verification_status === 'SUCCESS';
  },
};
