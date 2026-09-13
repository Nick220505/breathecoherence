import { NextResponse } from 'next/server';
import { getLocale } from 'next-intl/server';
import { z } from 'zod';

import { chatRequestSchema } from '@/features/chat/validators';
import { chatService } from '@/features/chat/service';
import type { ErrorResponse } from '@/lib/types';

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const locale = await getLocale();
    const body = await request.json();
    const { data, error, success } = chatRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Invalid request', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const chatResponse = await chatService.processChat(
      data.message,
      data.chatHistory,
      locale,
    );

    return NextResponse.json(chatResponse);
  } catch {
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to process chat request' },
      { status: 500 },
    );
  }
}
