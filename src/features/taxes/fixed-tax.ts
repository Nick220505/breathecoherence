import {
  FLORIDA_TAX_BASIS_POINTS,
  STORE_COUNTY,
  STORE_COUNTY_TAX_BASIS_POINTS,
  STORE_STATE,
} from './constants';
import type { FixedTaxInput, SalesTax } from './types';

const BASIS_POINTS = 10_000;

const NO_TAX: SalesTax = {
  stateTaxCents: 0,
  countyTaxCents: 0,
  taxCounty: null,
};

export function calculateFixedTax({
  subtotalCents,
  isStorePickup,
  shippingState,
}: FixedTaxInput): SalesTax | null {
  if (!isStorePickup)
    return shippingState && shippingState !== STORE_STATE ? NO_TAX : null;

  const getTaxCents = (basisPoints: number) =>
    Math.round((subtotalCents * basisPoints) / BASIS_POINTS);
  const stateTaxCents = getTaxCents(FLORIDA_TAX_BASIS_POINTS);
  const taxCents = getTaxCents(
    FLORIDA_TAX_BASIS_POINTS + STORE_COUNTY_TAX_BASIS_POINTS,
  );
  return {
    stateTaxCents,
    countyTaxCents: taxCents - stateTaxCents,
    taxCounty: STORE_COUNTY,
  };
}
