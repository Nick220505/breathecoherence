import 'server-only';
import { setTimeout } from 'node:timers/promises';

import { checkBotId } from 'botid/server';

import { reportError } from '@/lib/error-alerts';

import { BOT_CHECK_TIMEOUT_IN_MILLISECONDS } from './constants';
import { BotDetectedError } from './errors';

const failWhenSlow = async (): Promise<never> => {
  await setTimeout(BOT_CHECK_TIMEOUT_IN_MILLISECONDS, undefined, {
    ref: false,
  });
  throw new Error('The bot check took too long');
};

const isBotRequest = async (): Promise<boolean> => {
  try {
    const { isBot } = await Promise.race([
      checkBotId({ advancedOptions: { checkLevel: 'basic' } }),
      failWhenSlow(),
    ]);
    return isBot;
  } catch (error) {
    reportError('Error checking for bots:', error);
    return false;
  }
};

export const botCheckService = {
  /** An outage of the check lets everyone through, so it never stops a sale. */
  async rejectBots(): Promise<void> {
    if (process.env.NEXT_PUBLIC_BOT_CHECK !== 'on') return;
    if (await isBotRequest()) throw new BotDetectedError();
  },
};
