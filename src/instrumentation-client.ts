import { z } from 'zod';

import { startBotCheck } from '@/features/bot-check/browser';

z.config({ jitless: true });

if (process.env.NEXT_PUBLIC_BOT_CHECK === 'on') startBotCheck();
