import { afterEach, describe, expect, test, vi } from 'vitest';

import { getFirst } from '@/lib/get-first';

import { authClient } from './auth-client';
import { LOCALE_HEADER } from './locale';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('authClient', () => {
  test('sends the language of the page with every request', async () => {
    const mockFetch = vi.fn<typeof fetch>(async () =>
      Response.json({ success: true }),
    );
    vi.stubGlobal('document', { documentElement: { lang: 'es' } });

    await authClient.emailOtp.sendVerificationOtp({
      email: 'customer@example.com',
      type: 'email-verification',
      fetchOptions: { customFetchImpl: mockFetch },
    });

    const [, options] = getFirst(mockFetch.mock.calls);
    expect(new Headers(options?.headers).get(LOCALE_HEADER)).toBe('es');
  });
});
