import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('asks the model of the assistant with the key of the store', async () => {
  vi.stubEnv('GEMINI_API_KEY', 'test-key');
  const mockFetch = vi.fn<typeof fetch>(async () =>
    Response.json({
      candidates: [
        { content: { parts: [{ text: 'Hello' }] }, finishReason: 'STOP' },
      ],
    }),
  );
  vi.stubGlobal('fetch', mockFetch);
  const { model } = await import('./gemini');

  await model.doGenerate({
    prompt: [{ role: 'user', content: [{ type: 'text', text: 'Hi' }] }],
  });

  const [url, options] = mockFetch.mock.calls[0];
  expect(String(url)).toContain('/models/gemini-3.5-flash-lite:');
  expect(new Headers(options?.headers).get('x-goog-api-key')).toBe('test-key');
});

test('says at once that its key is missing', async () => {
  vi.stubEnv('GEMINI_API_KEY', '');

  await expect(import('./gemini')).rejects.toThrow(
    'Missing GEMINI_API_KEY environment variable',
  );
});
