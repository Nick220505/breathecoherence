import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { ChatProcessingError, ProductFetchError } from '@/features/chat/errors';
import { chatService } from '@/features/chat/service';
import {
  chatRequestSchema,
  type ChatResponse,
} from '@/features/chat/validators';
import { getRequestLocale } from '@/lib/locale';
import type { ErrorResponse } from '@/lib/types';

export const maxDuration = 60;

/**
 * AI chat endpoint
 * @description Process chat messages with AI for product recommendations and support. Public endpoint. Accepts an optional `locale` query parameter (`en` or `es`).
 * @body ChatRequest
 * @response ChatResponse
 * @responseDescription AI response with message and updated chat history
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
    const chatResponse = await chatService.processChat(data, locale);

    return NextResponse.json<ChatResponse>(chatResponse);
  } catch (error) {
    if (error instanceof ProductFetchError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 503 },
      );
    }
    if (error instanceof ChatProcessingError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message },
        { status: 500 },
      );
    }
    console.error('Error processing chat request:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to process chat request' },
      { status: 500 },
    );
  }
}
