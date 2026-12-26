import { expect, test } from 'vitest';

import { COMPANY_NAME, PRODUCTION_URL } from './site';

test('the address of the site is secure and ready to add a page to it', () => {
  expect(new URL(PRODUCTION_URL).protocol).toBe('https:');
  expect(new URL(PRODUCTION_URL).origin).toBe(PRODUCTION_URL);
});

test('the store has its public name', () => {
  expect(COMPANY_NAME).toBe('Breathe Coherence');
});
