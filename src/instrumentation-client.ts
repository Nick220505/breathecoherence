import { initBotId } from 'botid/client/core';
import { z } from 'zod';

import { BOT_CHECKED_API_PATHS } from '@/features/bot-check/constants';

z.config({ jitless: true });

if (process.env.NEXT_PUBLIC_BOT_CHECK === 'on') {
  initBotId({
    protect: BOT_CHECKED_API_PATHS.map((path) => ({
      path,
      method: 'POST',
      advancedOptions: { checkLevel: 'basic' },
    })),
  });
}
