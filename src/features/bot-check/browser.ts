import { initBotId } from 'botid/client/core';

import { BOT_CHECKED_API_PATHS } from './constants';

/**
 * BotID replaces `fetch` to add its proof, and fails with the event of the
 * script when it cannot load it. The request is then sent without the proof, so
 * the server decides: during an outage it lets everyone through.
 */
export function startBotCheck(): void {
  const sendWithoutProof = window.fetch;
  initBotId({
    protect: BOT_CHECKED_API_PATHS.map((path) => ({
      path,
      method: 'POST',
      advancedOptions: { checkLevel: 'basic' },
    })),
  });
  const sendWithProof = window.fetch;

  window.fetch = async (...request) => {
    try {
      return await sendWithProof(...request);
    } catch (error) {
      if (!(error instanceof Event)) throw error;
      return sendWithoutProof(...request);
    }
  };
}
