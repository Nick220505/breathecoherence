export type PayPalEnvironment = 'production' | 'sandbox';

export interface PayPalOrderItem {
  name: string;
  quantity: number;
  priceCents: number;
}

export interface PayPalOrderInput {
  items: PayPalOrderItem[];
  subtotalCents: number;
  taxCents: number;
  amountCents: number;
  orderId: string;
  customerEmail: string;
  customerName: string;
  customerAddress: string;
  customerCity: string;
  customerState: string;
  customerZipCode: string;
}

export interface PayPalCapture {
  id: string;
  status: string | undefined;
  isDeclined: boolean;
  amountCents: number;
}

export interface PayPalRefundInput {
  captureId: string;
  amountCents: number;
  refundId: string;
  paypalRequestId: string;
}

export interface PayPalRefund {
  id: string;
  status: string;
  amountCents: number | undefined;
  /** Our refund id, only when our server sent the refund. */
  customId: string | undefined;
}

export interface PayPalWebhookInput {
  webhookId: string;
  body: string;
  authAlgorithm: string;
  certificateUrl: string;
  transmissionId: string;
  transmissionSignature: string;
  transmissionTime: string;
}

export interface PayPalOrder {
  id: string;
  status: string;
  /** Our order id, only when our server created this PayPal order. */
  orderId: string | undefined;
  amountCents: number | undefined;
  currency: string | undefined;
  capture: PayPalCapture | undefined;
  payerEmail: string | undefined;
  payerName: string | undefined;
  payerAddress:
    | { address: string; city: string; state: string; zipCode: string }
    | undefined;
}
