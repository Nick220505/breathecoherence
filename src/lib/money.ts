export const CURRENCY = 'USD';
export const CARD_PAYMENT_CURRENCY = 'usd';
const CENTS_PER_UNIT = 100;

interface PricedItem {
  priceCents: number;
  quantity: number;
}

export function toCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

export function fromCents(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const absoluteCents = Math.abs(cents);
  const units = Math.trunc(absoluteCents / CENTS_PER_UNIT);
  const remainingCents = absoluteCents % CENTS_PER_UNIT;
  return `${sign}${units}.${String(remainingCents).padStart(2, '0')}`;
}

export function formatMoney(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: CURRENCY,
    currencyDisplay: 'narrowSymbol',
  }).format(fromCents(cents));
}

export function calculateSubtotal(items: PricedItem[]): number {
  return items.reduce(
    (subtotalCents, { priceCents, quantity }) =>
      subtotalCents + priceCents * quantity,
    0,
  );
}
