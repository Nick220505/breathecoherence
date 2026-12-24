import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import { ChatProcessingError, ProductFetchError } from '@/features/chat/errors';
import { chatService } from '@/features/chat/service';
import type { ChatResponse } from '@/features/chat/types';
import { chatRequestSchema } from '@/features/chat/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

export const maxDuration = 60;

/**
 * AI chat endpoint
 * @description Process public chat messages for product recommendations and support. Signed-in customers may receive their own order status context. Accepts an optional `locale` query parameter (`en` or `es`).
 * @body ChatRequest
 * @response ChatResponse
 * @responseDescription Answer of the assistant and the catalog products that it recommends
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { data, error, success } = chatRequestSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Invalid request', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = getRequestLocale(request);
    const session = await authService.getSession();
    const customerId =
      session?.user.role === 'USER' ? session.user.id : undefined;
    const chatResponse = await chatService.processChat(
      data,
      locale,
      customerId,
    );

    return NextResponse.json<ChatResponse>(chatResponse);
  } catch (error) {
    if (error instanceof ProductFetchError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 503 },
      );
    }
    if (error instanceof ChatProcessingError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 500 },
      );
    }
    reportError('Error processing chat request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to process chat request' },
      { status: 500 },
    );
  }
}
