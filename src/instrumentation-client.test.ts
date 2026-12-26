import { afterEach, expect, test, vi } from 'vitest';
import { z } from 'zod';

afterEach(() => {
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
