import { expect, test } from 'vitest';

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
