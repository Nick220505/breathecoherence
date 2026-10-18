const CURRENCY = 'USD';
const CENTS_PER_UNIT = 100;

export function toCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

export function fromCents(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

export function roundMoney(amount: number): number {
  return fromCents(toCents(amount));
}

export function toDecimalString(amount: number): string {
  return roundMoney(amount).toFixed(2);
}

export function formatMoney(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: CURRENCY,
    currencyDisplay: 'narrowSymbol',
  }).format(fromCents(cents));
}

export function formatPrice(amount: number, locale: string): string {
  return formatMoney(toCents(amount), locale);
}
