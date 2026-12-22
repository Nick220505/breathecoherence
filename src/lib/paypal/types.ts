export type PayPalEnvironment = 'production' | 'sandbox';

export interface PayPalOrderInput {
  amountCents: number;
  orderId: string;
  customerEmail: string;
  customerName: string;
  customerAddress: string;
  customerCity: string;
  customerState: string;
  customerZipCode: string;
}

export interface PayPalOrder {
  id: string;
  status: string;
  customId: string | undefined;
  payerEmail: string | undefined;
  payerName: string | undefined;
  payerAddress:
    | { address: string; city: string; state: string; zipCode: string }
    | undefined;
}
