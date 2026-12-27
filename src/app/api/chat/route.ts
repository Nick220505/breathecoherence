import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { authService } from '@/features/auth/service';
import {
  ChatDailyLimitError,
  ChatProcessingError,
  ChatVisitorDailyLimitError,
  ChatVisitorLimitError,
  ProductFetchError,
} from '@/features/chat/errors';
import { createEventStream } from '@/features/chat/events';
import { chatService } from '@/features/chat/service';
import { chatRequestSchema } from '@/features/chat/validators';
import { reportError } from '@/lib/error-alerts';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

export const maxDuration = 60;

const getIpAddress = (request: NextRequest): string =>
  request.headers.get('x-real-ip') ?? 'unknown';

/**
 * AI chat endpoint
 * @description Process public chat messages for product recommendations and support. Signed-in customers may receive their own order status context. Accepts an optional `locale` query parameter (`en` or `es`). Limited per visitor and per day. The answer is sent while it is written, one JSON event per line: `text` events with the next piece of the answer, and an `answer` event at the end with the whole answer and its products. An answer that fails halfway closes without the `answer` event.
 * @body ChatRequest
 * @response ChatEvent
 * @responseDescription Pieces of the answer, and the whole answer with the catalog products that it recommends
 * @responseContentType application/x-ndjson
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
    const userId = session?.user.id;
    const events = chatService.processChat(data, locale, {
      userId,
      customerId: session?.user.role === 'USER' ? userId : undefined,
      ipAddress: getIpAddress(request),
    });

    const { value: firstEvent, done } = await events.next();
    if (done) throw new ChatProcessingError();

    return new NextResponse(createEventStream(firstEvent, events), {
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (
      error instanceof ChatVisitorLimitError ||
      error instanceof ChatVisitorDailyLimitError
    ) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 429 },
      );
    }
    if (error instanceof ChatDailyLimitError) {
      reportError('The chat reached its daily message limit');
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.name },
        { status: 503 },
      );
    }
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
