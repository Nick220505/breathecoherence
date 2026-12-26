import { describe, expect, test } from 'vitest';

import * as errors from './errors';

/** The API sends the name to the browser, which uses it to find the text. */
test.each(Object.entries(errors))(
  '%s keeps its name and explains itself',
  (name, CustomError) => {
    const error = new CustomError();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).not.toBe('');
  },
);

test('no two errors give the same explanation', () => {
  const messages = Object.values(errors).map(
    (CustomError) => new CustomError().message,
  );

  expect(new Set(messages).size).toBe(messages.length);
});

describe('InsufficientStockError', () => {
  const { InsufficientStockError } = errors;
  const generalMessage = 'Insufficient stock to fulfill the order';

  test('says how many units are left, also when there are none', () => {
    expect(new InsufficientStockError('Cube', 2, 5).message).toBe(
      'Insufficient stock for Cube. Available: 2, Requested: 5',
    );
    expect(new InsufficientStockError('Cube', 0, 1).message).toBe(
      'Insufficient stock for Cube. Available: 0, Requested: 1',
    );
  });

  test.each([
    ['nothing', new InsufficientStockError()],
    ['only the product', new InsufficientStockError('Cube')],
    ['no requested units', new InsufficientStockError('Cube', 2)],
  ])('stays general when it knows %s', (_, error) => {
    expect(error.message).toBe(generalMessage);
  });
});
