import { expect, test } from 'vitest';

import {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
  MAX_STORE_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_HOUR,
} from './constants';

test('one visitor cannot use all the messages of the store', () => {
  expect(MAX_VISITOR_MESSAGES_PER_HOUR).toBeLessThan(
    MAX_VISITOR_MESSAGES_PER_DAY,
  );
  expect(MAX_VISITOR_MESSAGES_PER_DAY).toBeLessThan(MAX_STORE_MESSAGES_PER_DAY);
});

test('a message that was accepted also fits in the history', () => {
  expect(MAX_HISTORY_MESSAGE_LENGTH).toBeGreaterThanOrEqual(MAX_MESSAGE_LENGTH);
});

test('the history ends with the same number of questions and answers', () => {
  expect(MAX_HISTORY_MESSAGES % 2).toBe(0);
});
