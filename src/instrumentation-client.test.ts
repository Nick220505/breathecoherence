import { initBotId } from 'botid/client/core';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { z } from 'zod';

vi.mock('botid/client/core', () => ({ initBotId: vi.fn() }));

beforeEach(() => {
  vi.mocked(initBotId).mockClear();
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
  expect(initBotId).not.toHaveBeenCalled();

  vi.stubEnv('NEXT_PUBLIC_BOT_CHECK', 'on');
  vi.resetModules();
  await import('./instrumentation-client');

  const free = { method: 'POST', advancedOptions: { checkLevel: 'basic' } };
  expect(initBotId).toHaveBeenCalledExactlyOnceWith({
    protect: [
      { path: '/api/auth/sign-up/email', ...free },
      { path: '/api/auth/email-otp/request-password-reset', ...free },
      { path: '/api/stripe/create-payment-intent', ...free },
      { path: '/api/paypal/create-order', ...free },
    ],
  });
});
