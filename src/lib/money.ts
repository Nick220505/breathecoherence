const CURRENCY = 'USD';
const CENTS_PER_UNIT = 100;

export function toCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

export function fromCents(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

export function centsToDecimalString(cents: number): string {
  const units = Math.trunc(cents / CENTS_PER_UNIT);
  const remainingCents = cents % CENTS_PER_UNIT;
  return `${units}.${String(remainingCents).padStart(2, '0')}`;
}

export function formatMoney(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: CURRENCY,
    currencyDisplay: 'narrowSymbol',
  }).format(fromCents(cents));
}
