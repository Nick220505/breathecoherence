import { expect, test } from 'vitest';

import {
  RefundActionNotAllowedError,
  RefundNotFoundError,
  RefundRejectedError,
} from './errors';

/** The API sends the name to the browser, which uses it to find the text. */
test.each([
  { name: 'RefundNotFoundError', error: new RefundNotFoundError() },
  {
    name: 'RefundActionNotAllowedError',
    error: new RefundActionNotAllowedError(),
  },
  { name: 'RefundRejectedError', error: new RefundRejectedError('Too old') },
])('$name keeps its name and explains itself', ({ name, error }) => {
  expect(error).toBeInstanceOf(Error);
  expect(error.name).toBe(name);
  expect(error.message).not.toBe('');
});

test('a rejection keeps the reason of the provider apart', () => {
  expect(new RefundRejectedError('Too old')).toMatchObject({
    reason: 'Too old',
    message: 'The payment provider rejected the refund: Too old',
  });
});
