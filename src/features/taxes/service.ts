import 'server-only';

import Stripe from 'stripe';

import { CARD_PAYMENT_CURRENCY } from '@/features/checkout/constants';
import {
  calculateFixedTax,
  calculateSubtotal,
} from '@/features/checkout/pricing';
import type { ShippingAddress } from '@/features/orders/types';
import { reportError } from '@/lib/error-alerts';
import { stripe } from '@/lib/stripe';

import { TaxAddressNotFoundError, TaxCalculationFailedError } from './errors';
import type { OrderSalesTax, SalesTaxInput, TaxableItem } from './types';

const PHYSICAL_GOODS_TAX_CODE = 'txcd_99999999';
const MAX_LINES_PER_PAGE = 100;
const REQUEST_OPTIONS: Stripe.RequestOptions = {
  timeout: 10_000,
  maxNetworkRetries: 1,
};

export const taxService = {
  async calculate({
    items,
    isStorePickup,
    shippingAddress,
  }: SalesTaxInput): Promise<OrderSalesTax> {
    const fixedTax = calculateFixedTax({
      subtotalCents: calculateSubtotal(items),
      isStorePickup,
      shippingState: shippingAddress.state,
    });
    if (fixedTax) {
      const taxCents = fixedTax.stateTaxCents + fixedTax.countyTaxCents;
      return { ...fixedTax, itemTaxCents: splitTax(taxCents, items) };
    }

    try {
      const deliveryTax = await getFloridaDeliveryTax(items, shippingAddress);
      return deliveryTax;
    } catch (error) {
      if (
        error instanceof Stripe.errors.StripeError &&
        error.code === 'customer_tax_location_invalid'
      )
        throw new TaxAddressNotFoundError();
      reportError('Sales tax calculation failed:', error);
      throw new TaxCalculationFailedError();
    }
  },
};

const splitTax = (taxCents: number, items: TaxableItem[]): number[] => {
  const subtotalCents = calculateSubtotal(items);
  if (subtotalCents === 0) return items.map(() => 0);

  const getShare = (amountCents: number) =>
    Math.round((taxCents * amountCents) / subtotalCents);
  let earlierCents = 0;
  return items.map(({ priceCents, quantity }) => {
    const itemsCents = earlierCents + priceCents * quantity;
    const itemTaxCents = getShare(itemsCents) - getShare(earlierCents);
    earlierCents = itemsCents;
    return itemTaxCents;
  });
};

const getFloridaDeliveryTax = async (
  items: TaxableItem[],
  { address, city, state, zipCode }: ShippingAddress,
): Promise<OrderSalesTax> => {
  const calculation = await stripe.tax.calculations.create(
    {
      currency: CARD_PAYMENT_CURRENCY,
      customer_details: {
        address: {
          line1: address,
          city,
          state,
          postal_code: zipCode,
          country: 'US',
        },
        address_source: 'shipping',
      },
      line_items: items.map(({ priceCents, quantity }, index) => ({
        amount: priceCents * quantity,
        quantity,
        reference: String(index),
        tax_behavior: 'exclusive',
        tax_code: PHYSICAL_GOODS_TAX_CODE,
      })),
    },
    REQUEST_OPTIONS,
  );
  if (!calculation.id) throw new Error('Stripe Tax returned no calculation');

  const { data: lines } = await stripe.tax.calculations.listLineItems(
    calculation.id,
    { limit: MAX_LINES_PER_PAGE, expand: ['data.tax_breakdown'] },
    REQUEST_OPTIONS,
  );

  const taxes = lines.flatMap(({ tax_breakdown }) => tax_breakdown ?? []);
  const stateTaxes = taxes.filter(
    ({ jurisdiction }) => jurisdiction.level === 'state',
  );
  const isCollecting =
    stateTaxes.length > 0 &&
    stateTaxes.every(
      ({ taxability_reason }) => taxability_reason !== 'not_collecting',
    );
  if (!isCollecting)
    throw new Error('Stripe Tax is not collecting the sales tax of Florida');

  const stateTaxCents = stateTaxes.reduce((sum, { amount }) => sum + amount, 0);
  const countyTax = taxes.find(
    ({ jurisdiction }) => jurisdiction.level === 'county',
  );
  const itemTaxCents = items.map((_, index) => {
    const line = lines.find(({ reference }) => reference === String(index));
    if (!line) throw new Error('Stripe Tax left out a product of the order');
    return line.amount_tax;
  });
  return {
    stateTaxCents,
    countyTaxCents: calculation.tax_amount_exclusive - stateTaxCents,
    taxCounty: countyTax?.jurisdiction.display_name ?? null,
    itemTaxCents,
  };
};
