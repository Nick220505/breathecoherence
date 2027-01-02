import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { getAuthenticatorCode } from './authenticator-app';

/** The key and the codes of the examples in RFC 6238, without two digits. */
const EXAMPLE_ADDRESS =
  'otpauth://totp/Store:ana@example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test.each([
  { seconds: 59, code: '287082' },
  { seconds: 1_111_111_109, code: '081804' },
  { seconds: 1_111_111_111, code: '050471' },
  { seconds: 1_234_567_890, code: '005924' },
  { seconds: 2_000_000_000, code: '279037' },
  { seconds: 20_000_000_000, code: '353130' },
])(
  'gives the code $code of the standard at the second $seconds',
  ({ seconds, code }) => {
    vi.setSystemTime(seconds * 1_000);

    expect(getAuthenticatorCode(EXAMPLE_ADDRESS)).toBe(code);
  },
);

test('the code changes every 30 seconds', () => {
  vi.setSystemTime(60_000);
  const code = getAuthenticatorCode(EXAMPLE_ADDRESS);

  vi.setSystemTime(89_999);
  expect(getAuthenticatorCode(EXAMPLE_ADDRESS)).toBe(code);

  vi.setSystemTime(90_000);
  expect(getAuthenticatorCode(EXAMPLE_ADDRESS)).not.toBe(code);
});
