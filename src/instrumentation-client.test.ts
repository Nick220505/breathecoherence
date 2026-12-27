import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';

import { startBotCheck } from '@/features/bot-check/browser';

vi.mock('@/features/bot-check/browser', () => ({ startBotCheck: vi.fn() }));

beforeEach(() => {
  vi.mocked(startBotCheck).mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test('forms are checked without code that the script policy would block', async () => {
  await import('./instrumentation-client');
  const createCodeFromText = vi.spyOn(globalThis, 'Function');

  const { success } = z
    .object({ name: z.string().min(1) })
    .safeParse({ name: 'Ana' });

  expect(success).toBe(true);
  expect(createCodeFromText).not.toHaveBeenCalled();
});

test('the browser joins the bot check only when it is turned on', async () => {
  vi.resetModules();
  await import('./instrumentation-client');
  expect(startBotCheck).not.toHaveBeenCalled();

  vi.stubEnv('NEXT_PUBLIC_BOT_CHECK', 'on');
  vi.resetModules();
  await import('./instrumentation-client');

  expect(startBotCheck).toHaveBeenCalledOnce();
});
