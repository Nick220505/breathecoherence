import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { authService } from '@/features/auth/service';
import {
  ChatDailyLimitError,
  ChatProcessingError,
  ChatVisitorDailyLimitError,
  ChatVisitorLimitError,
  ProductFetchError,
} from '@/features/chat/errors';
import { chatService } from '@/features/chat/service';
import type { ChatEvent } from '@/features/chat/types';

import { POST } from './route';

vi.mock('server-only', () => ({}));
vi.mock('@/i18n/routing', () => ({
  routing: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
  },
}));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: vi.fn() },
}));

vi.mock('@/features/chat/service', () => ({
  chatService: { processChat: vi.fn() },
}));

const answerEvent: ChatEvent = {
  type: 'answer',
  answer: {
    response: 'Here are some product recommendations',
    recommendedProducts: [
      {
        id: 'prod-1',
        name: 'Product 1',
        priceCents: 10_000,
        stock: 5,
        imageUrl: null,
        category: { name: 'Electronics', slug: null },
      },
    ],
  },
};

const mockEvents = (events: ChatEvent[], error?: Error) => {
  vi.mocked(chatService.processChat).mockImplementation(async function* () {
    yield* events;
    if (error) throw error;
  });
};

const parseEvents = (body: string): unknown[] =>
  body
    .trimEnd()
    .split('\n')
    .map((line) => JSON.parse(line));

describe('Chat API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getSession).mockResolvedValue(null);
    mockEvents([{ type: 'text', text: 'Here are' }, answerEvent]);
  });

  test('processes chat request (public endpoint)', async () => {
    await testApiHandler({
      appHandler: { POST },
      url: '/api/chat?locale=es',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Show me some products',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(200);
        expect(response.headers.get('content-type')).toBe(
          'application/x-ndjson; charset=utf-8',
        );
        expect(parseEvents(await response.text())).toEqual([
          { type: 'text', text: 'Here are' },
          answerEvent,
        ]);
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Show me some products' }),
          'es',
          expect.objectContaining({ userId: undefined }),
        );
      },
    });
  });

  test('falls back to the default locale without a locale parameter', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Show me some products',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(200);
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Show me some products' }),
          'en',
          expect.objectContaining({ userId: undefined }),
        );
      },
    });
  });

  test('passes the authenticated customer ID for private order context', async () => {
    vi.mocked(authService.getSession).mockResolvedValue({
      user: { id: 'customer-1', role: 'USER' },
    } as never);

    await testApiHandler({
      appHandler: { POST },
      url: '/api/chat',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'My order status?',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(200);
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'My order status?' }),
          'en',
          {
            userId: 'customer-1',
            customerId: 'customer-1',
            ipAddress: 'unknown',
          },
        );
      },
    });
  });

  test('does not pass personal order context for non-customer roles', async () => {
    vi.mocked(authService.getSession).mockResolvedValue({
      user: { id: 'admin-1', role: 'ADMIN' },
    } as never);

    await testApiHandler({
      appHandler: { POST },
      url: '/api/chat',
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ message: 'Hello', chatHistory: [] }),
        });

        expect(response.status).toBe(200);
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Hello' }),
          'en',
          { userId: 'admin-1', customerId: undefined, ipAddress: 'unknown' },
        );
      },
    });
  });

  test('validates request body - empty message', async () => {
    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: '',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(chatService.processChat).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - message too long', async () => {
    const longMessage = 'a'.repeat(1001);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: longMessage,
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(chatService.processChat).not.toHaveBeenCalled();
      },
    });
  });

  test('validates request body - chat history too long', async () => {
    const longHistory = Array(21).fill({
      role: 'user',
      content: 'message',
    });

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Hello',
            chatHistory: longHistory,
          }),
        });

        expect(response.status).toBe(400);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json).toHaveProperty('details');
        expect(chatService.processChat).not.toHaveBeenCalled();
      },
    });
  });

  test.each([
    { error: new ChatVisitorLimitError(), status: 429 },
    { error: new ChatVisitorDailyLimitError(), status: 429 },
    { error: new ChatDailyLimitError(), status: 503 },
  ])('answers $status with $error.name', async ({ error, status }) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mockEvents([], error);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          headers: { 'x-real-ip': '203.0.113.7' },
          body: JSON.stringify({ message: 'Hello', chatHistory: [] }),
        });

        expect(response.status).toBe(status);
        expect(await response.json()).toHaveProperty('errorCode', error.name);
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.anything(),
          'en',
          expect.objectContaining({ ipAddress: '203.0.113.7' }),
        );
      },
    });
  });

  test('handles ProductFetchError', async () => {
    mockEvents([], new ProductFetchError());

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Show me some products',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(503);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json.errorCode).toBe('ProductFetchError');
      },
    });
  });

  test('handles ChatProcessingError', async () => {
    mockEvents([], new ChatProcessingError());

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Show me some products',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(500);
        const json = await response.json();
        expect(json).toHaveProperty('error');
        expect(json.errorCode).toBe('ChatProcessingError');
      },
    });
  });

  test('closes without the whole answer when the assistant stops halfway', async () => {
    mockEvents([{ type: 'text', text: 'Here are' }], new ChatProcessingError());

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ message: 'Hello', chatHistory: [] }),
        });

        expect(response.status).toBe(200);
        expect(parseEvents(await response.text())).toEqual([
          { type: 'text', text: 'Here are' },
        ]);
      },
    });
  });

  test('handles an assistant that says nothing', async () => {
    mockEvents([]);

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({ message: 'Hello', chatHistory: [] }),
        });

        expect(response.status).toBe(500);
      },
    });
  });

  test('handles generic service errors', async () => {
    mockEvents([], new Error('Unexpected error'));

    await testApiHandler({
      appHandler: { POST },
      test: async ({ fetch }) => {
        const response = await fetch({
          method: 'POST',
          body: JSON.stringify({
            message: 'Show me some products',
            chatHistory: [],
          }),
        });

        expect(response.status).toBe(500);
        const json = await response.json();
        expect(json).toHaveProperty('error');
      },
    });
  });
});
