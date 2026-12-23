import { testApiHandler } from 'next-test-api-route-handler';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { authService } from '@/features/auth/service';
import { ChatProcessingError, ProductFetchError } from '@/features/chat/errors';
import { chatService } from '@/features/chat/service';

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

describe('Chat API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(authService.getSession).mockResolvedValue(null);
    vi.mocked(chatService.processChat).mockResolvedValue({
      response: 'Here are some product recommendations',
      recommendedProducts: [
        {
          id: 'prod-1',
          name: 'Product 1',
          priceCents: 10_000,
          stock: 5,
          category: { name: 'Electronics', defaultName: 'Electronics' },
        },
      ],
    });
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
        const json = await response.json();
        expect(json).toHaveProperty('response');
        expect(json).toHaveProperty('recommendedProducts');
        expect(chatService.processChat).toHaveBeenCalledWith(
          expect.objectContaining({ message: 'Show me some products' }),
          'es',
          undefined,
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
          undefined,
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
          'customer-1',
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
          undefined,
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

  test('handles ProductFetchError', async () => {
    vi.mocked(chatService.processChat).mockRejectedValue(
      new ProductFetchError(),
    );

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
    vi.mocked(chatService.processChat).mockRejectedValue(
      new ChatProcessingError(),
    );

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

  test('handles generic service errors', async () => {
    vi.mocked(chatService.processChat).mockRejectedValue(
      new Error('Unexpected error'),
    );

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
