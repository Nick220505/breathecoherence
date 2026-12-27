import { setTimeout } from 'node:timers/promises';

import { checkBotId } from 'botid/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { reportError } from '@/lib/error-alerts';

import { BOT_CHECK_TIMEOUT_IN_MILLISECONDS } from './constants';
import { BotDetectedError } from './errors';
import { botCheckService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }));
vi.mock('botid/server', () => ({ checkBotId: vi.fn() }));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));

const person = {
  isHuman: true,
  isBot: false,
  isVerifiedBot: false,
  verifiedBotName: undefined,
  verifiedBotCategory: undefined,
  bypassed: false,
  classificationReason: undefined,
  classificationCategory: undefined,
};

const neverAnswers = () => new Promise<never>(() => undefined);

describe('botCheckService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_BOT_CHECK', 'on');
    vi.mocked(setTimeout).mockImplementation(neverAnswers);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test.each(['', 'off'])('asks nobody when it is "%s"', async (value) => {
    vi.stubEnv('NEXT_PUBLIC_BOT_CHECK', value);

    await expect(botCheckService.rejectBots()).resolves.toBeUndefined();
    expect(checkBotId).not.toHaveBeenCalled();
  });

  test('accepts a person with the free check', async () => {
    vi.mocked(checkBotId).mockResolvedValue(person);

    await expect(botCheckService.rejectBots()).resolves.toBeUndefined();
    expect(checkBotId).toHaveBeenCalledExactlyOnceWith({
      advancedOptions: { checkLevel: 'basic' },
    });
  });

  test('rejects a bot', async () => {
    vi.mocked(checkBotId).mockResolvedValue({
      ...person,
      isHuman: false,
      isBot: true,
    });

    await expect(botCheckService.rejectBots()).rejects.toThrow(
      BotDetectedError,
    );
    expect(reportError).not.toHaveBeenCalled();
  });

  test('accepts everyone and sends an alert when the check fails', async () => {
    const outage = new Error('No answer');
    vi.mocked(checkBotId).mockRejectedValue(outage);

    await expect(botCheckService.rejectBots()).resolves.toBeUndefined();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      'Error checking for bots:',
      outage,
    );
  });

  test('does not keep the customer waiting for a slow check', async () => {
    vi.mocked(checkBotId).mockImplementation(neverAnswers);
    vi.mocked(setTimeout).mockResolvedValue(undefined);

    await expect(botCheckService.rejectBots()).resolves.toBeUndefined();
    expect(setTimeout).toHaveBeenCalledExactlyOnceWith(
      BOT_CHECK_TIMEOUT_IN_MILLISECONDS,
      undefined,
      { ref: false },
    );
    expect(reportError).toHaveBeenCalledOnce();
  });
});
