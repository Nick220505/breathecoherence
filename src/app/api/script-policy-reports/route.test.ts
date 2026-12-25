import { testApiHandler } from 'next-test-api-route-handler';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { getFirst } from '@/lib/get-first';

import { POST } from './route';

const sendReport = async (body: string) => {
  let status = 0;
  await testApiHandler({
    appHandler: { POST },
    test: async ({ fetch }) => {
      const response = await fetch({
        method: 'POST',
        headers: { 'content-type': 'application/csp-report' },
        body,
      });
      status = response.status;
    },
  });
  return status;
};

const buildReport = (blockedUri: string) =>
  JSON.stringify({
    'csp-report': {
      'blocked-uri': blockedUri,
      'document-uri': 'https://shop.test/en/reset-password?token=secret',
      'effective-directive': 'script-src-elem',
      'original-policy': "default-src 'self'",
    },
  });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

test('logs what would be blocked, without the query of any address', async () => {
  await expect(
    sendReport(buildReport('https://ads.test/script.js?id=1')),
  ).resolves.toBe(204);

  expect(vi.mocked(console.warn).mock.calls).toEqual([
    [
      'Script policy: script-src-elem blocks https://ads.test/script.js on https://shop.test/en/reset-password',
    ],
  ]);
});

test('does not let a report add lines to the log', async () => {
  await sendReport(
    buildReport(`https://ads.test/\nfake line${'x'.repeat(999)}`),
  );

  const [line] = getFirst(vi.mocked(console.warn).mock.calls);
  expect(line).not.toContain('\n');
  expect(String(line).length).toBeLessThan(500);
});

test('ignores browser extensions', async () => {
  await expect(
    sendReport(buildReport('chrome-extension://abc/script.js')),
  ).resolves.toBe(204);

  expect(console.warn).not.toHaveBeenCalled();
});

test.each(['not json', '{}', '[]'])('rejects %s', async (body) => {
  await expect(sendReport(body)).resolves.toBe(400);

  expect(console.warn).not.toHaveBeenCalled();
});
