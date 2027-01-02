import { isPasswordCompromised } from 'better-auth/plugins';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { reportError } from '@/lib/error-alerts';

import { isLeakedPassword } from './leaked-passwords';

vi.mock('server-only', () => ({}));
vi.mock('better-auth/plugins', () => ({ isPasswordCompromised: vi.fn() }));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('isLeakedPassword', () => {
  test.each([true, false])('answers %s like the service', async (isLeaked) => {
    vi.mocked(isPasswordCompromised).mockResolvedValue(isLeaked);

    await expect(isLeakedPassword('password')).resolves.toBe(isLeaked);
  });

  test('accepts the password and reports it when the service fails', async () => {
    const error = new Error('service is down');
    vi.mocked(isPasswordCompromised).mockRejectedValue(error);

    await expect(isLeakedPassword('password')).resolves.toBe(false);
    expect(reportError).toHaveBeenCalledWith(expect.any(String), error);
  });

  test('accepts the password when the service takes too long', async () => {
    vi.useFakeTimers();
    vi.mocked(isPasswordCompromised).mockReturnValue(new Promise(() => {}));

    const answer = isLeakedPassword('password');
    await vi.advanceTimersByTimeAsync(3_000);

    await expect(answer).resolves.toBe(false);
  });
});
