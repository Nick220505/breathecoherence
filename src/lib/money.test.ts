import { describe, expect, test } from 'vitest';

import { centsToDecimalString, formatMoney, fromCents, toCents } from './money';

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

describe('centsToDecimalString', () => {
  test('formats cent values as plain decimal strings', () => {
    expect(centsToDecimalString(5)).toBe('0.05');
    expect(centsToDecimalString(1999)).toBe('19.99');
    expect(centsToDecimalString(2120)).toBe('21.20');
    expect(centsToDecimalString(21000)).toBe('210.00');
    expect(centsToDecimalString(0)).toBe('0.00');
  });

  test('pads single-digit cent remainders', () => {
    expect(centsToDecimalString(101)).toBe('1.01');
    expect(centsToDecimalString(109)).toBe('1.09');
  });

  test('formats negative values as signed decimals for refunds', () => {
    expect(centsToDecimalString(-5)).toBe('-0.05');
    expect(centsToDecimalString(-1999)).toBe('-19.99');
    expect(centsToDecimalString(-21000)).toBe('-210.00');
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
