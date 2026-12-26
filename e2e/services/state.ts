export interface SentEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface FakePaymentIntent {
  id: string;
  object: 'payment_intent';
  status: string;
  amount: number;
  amount_received: number;
  currency: string;
  client_secret: string;
  metadata: Record<string, string>;
}

export interface FakeRefund {
  id: string;
  object: 'refund';
  status: string;
  amount: number;
  payment_intent: string;
  metadata: Record<string, string>;
}

export interface FakeTaxLine {
  reference: string;
  amount_tax: number;
  tax_breakdown: {
    amount: number;
    jurisdiction: { level: string; display_name: string };
    taxability_reason: string;
  }[];
}

export interface FakePayPalOrder {
  id: string;
  status: string;
  purchase_units: {
    amount: { currency_code: string; value: string };
    custom_id?: string;
    payments?: {
      captures: { id: string; status?: string; amount: { value: string } }[];
    };
  }[];
  payer?: { email_address?: string };
}

export interface FakePayPalRefund {
  id: string;
  status: string;
}

/** What the fake services remember while the store is running. */
export const state = {
  emails: new Array<SentEmail>(),
  paymentIntents: new Map<string, FakePaymentIntent>(),
  refunds: new Map<string, FakeRefund>(),
  taxCalculations: new Map<string, FakeTaxLine[]>(),
  paypalOrders: new Map<string, FakePayPalOrder>(),
  paypalRefunds: new Map<string, FakePayPalRefund>(),
  photos: new Map<string, { content: ArrayBuffer; contentType: string }>(),
};
