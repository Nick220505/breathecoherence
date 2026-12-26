import { existsSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from 'vitest';

import {
  CUSTOM_BLEND_IMAGE_PATH,
  CUSTOM_BLEND_PRICE_CENTS,
  DEFAULT_MIN_STOCK,
  MAX_ENCODED_IMAGE_LENGTH,
  MAX_PRICE_CENTS,
  MAX_STOCK_UNITS,
  MIN_PRICE_CENTS,
  PRODUCT_NAME_MAX_LENGTH,
} from './constants';
import { products } from './schema';
import { createProductSchema } from './validators';

const LARGEST_DATABASE_INTEGER = 2 ** 31 - 1;
/** Vercel rejects a request with a longer body. */
const MAX_REQUEST_LENGTH = 4_500_000;

const product = {
  name: 'Cube',
  description: 'A resin figure',
  categoryId: 'category-1',
  image: null,
  priceCents: MAX_PRICE_CENTS,
  stock: MAX_STOCK_UNITS,
  minStock: DEFAULT_MIN_STOCK,
};

test('the photo of a custom blend exists', () => {
  expect(
    existsSync(path.join(process.cwd(), 'public', CUSTOM_BLEND_IMAGE_PATH)),
  ).toBe(true);
});

test('the largest price and stock fit in the database', () => {
  expect(MAX_PRICE_CENTS).toBeLessThanOrEqual(LARGEST_DATABASE_INTEGER);
  expect(MAX_STOCK_UNITS).toBeLessThanOrEqual(LARGEST_DATABASE_INTEGER);
});

test('a custom blend costs a price that a product could have', () => {
  expect(CUSTOM_BLEND_PRICE_CENTS).toBeGreaterThanOrEqual(MIN_PRICE_CENTS);
  expect(CUSTOM_BLEND_PRICE_CENTS).toBeLessThanOrEqual(MAX_PRICE_CENTS);
});

test('the longest name fits in the form and in the database', () => {
  const name = 'a'.repeat(PRODUCT_NAME_MAX_LENGTH);

  expect(createProductSchema.safeParse({ ...product, name }).success).toBe(
    true,
  );
  expect(
    createProductSchema.safeParse({ ...product, name: `${name}a` }).success,
  ).toBe(false);
  expect(products.name.getSQLType()).toBe(
    `varchar(${PRODUCT_NAME_MAX_LENGTH})`,
  );
});

test('the largest photo fits in one request', () => {
  expect(MAX_ENCODED_IMAGE_LENGTH).toBeLessThan(MAX_REQUEST_LENGTH);
});
