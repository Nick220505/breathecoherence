import { describe, expect, test } from 'vitest';

import {
  formatMoney,
  formatPrice,
  fromCents,
  roundMoney,
  toCents,
  toDecimalString,
} from './money';

describe('toCents', () => {
  test('converts dollars to exact cents', () => {
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(21.25)).toBe(2125);
    expect(toCents(1.15)).toBe(115);
    expect(toCents(0)).toBe(0);
  });

  test('rounds away floating point drift', () => {
    expect(toCents(0.1 + 0.2)).toBe(30);
  });
});

describe('fromCents', () => {
  test('converts cents back to dollars', () => {
    expect(fromCents(1999)).toBe(19.99);
    expect(fromCents(2125)).toBe(21.25);
  });
});

describe('round trip', () => {
  test('every cent value survives a conversion round trip', () => {
    for (let cents = 0; cents <= 100_000; cents++) {
      expect(toCents(fromCents(cents))).toBe(cents);
    }
  });
});

describe('roundMoney', () => {
  test('rounds amounts to two decimal places', () => {
    expect(roundMoney(19.994)).toBe(19.99);
    expect(roundMoney(19.996)).toBe(20);
    expect(roundMoney(0.1 + 0.2)).toBe(0.3);
  });
});

describe('toDecimalString', () => {
  test('formats amounts as plain decimal strings', () => {
    expect(toDecimalString(21.19)).toBe('21.19');
    expect(toDecimalString(21.2)).toBe('21.20');
    expect(toDecimalString(210)).toBe('210.00');
    expect(toDecimalString(0)).toBe('0.00');
  });
});

describe('formatMoney', () => {
  test('formats exact US currency strings for en', () => {
    expect(formatMoney(1999, 'en')).toBe('$19.99');
    expect(formatMoney(123456, 'en')).toBe('$1,234.56');
    expect(formatMoney(0, 'en')).toBe('$0.00');
  });

  test('uses the Spanish decimal separator and narrow dollar symbol for es', () => {
    const formatted = formatMoney(1999, 'es');
    expect(formatted).toContain('19,99');
    expect(formatted).not.toContain('US$');
  });
});

describe('formatPrice', () => {
  test('formats dollar amounts as US currency for en', () => {
    expect(formatPrice(19.99, 'en')).toBe('$19.99');
    expect(formatPrice(1234.56, 'en')).toBe('$1,234.56');
    expect(formatPrice(0, 'en')).toBe('$0.00');
  });

  test('uses the Spanish decimal separator for es', () => {
    expect(formatPrice(19.99, 'es')).toContain('19,99');
  });
});
