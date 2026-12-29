import type { OrderItem } from '@/features/orders/schema';
import type { ShippingAddress } from '@/features/orders/types';

export type TaxableItem = Pick<OrderItem, 'priceCents' | 'quantity'>;

export interface SalesTaxInput {
  items: TaxableItem[];
  isStorePickup: boolean;
  shippingAddress: ShippingAddress;
}

export interface SalesTax {
  stateTaxCents: number;
  countyTaxCents: number;
  taxCounty: string | null;
}

export type OrderSalesTax = SalesTax & { itemTaxCents: number[] };

export interface FixedTaxInput {
  subtotalCents: number;
  isStorePickup: boolean;
  shippingState: string;
}
