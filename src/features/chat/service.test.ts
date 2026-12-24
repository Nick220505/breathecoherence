import { APICallError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import { orderService } from '@/features/orders/service';
import type { OrderWithUser } from '@/features/orders/types';
import { productService } from '@/features/products/service';
import type { CatalogProduct } from '@/features/products/types';

import { ChatProcessingError, ProductFetchError } from './errors';
import { chatService } from './service';

const { generate } = vi.hoisted(() => ({
  generate: vi.fn<MockLanguageModelV4['doGenerate']>(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/gemini', () => ({
  model: new MockLanguageModelV4({
    doGenerate: (options) => generate(options),
  }),
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { getUpcomingAvailability: vi.fn() },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getAll: vi.fn() },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getCatalog: vi.fn() },
}));

const chatRequest = {
  message: 'Can you help me?',
  chatHistory: [],
};

const buildProduct = (
  overrides: Partial<CatalogProduct> = {},
): CatalogProduct => ({
  id: 'product-1',
  name: 'Esencia de Álamo',
  description: 'Para miedos vagos e inexplicables.',
  priceCents: 1_999,
  stock: 12,
  category: {
    id: 'category-1',
    name: 'Esencia Floral',
    defaultName: 'Flower Essence',
    slug: 'flower-essence',
    description: 'Remedies',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  },
  ...overrides,
});

const buildOrder = (index: number): OrderWithUser => ({
  id: `order-${index}`,
  totalCents: 5_000,
  status: 'SHIPPED',
  paymentMethod: 'CARD',
  paidWithoutStockAt: null,
  createdAt: new Date('2026-12-01T12:00:00.000Z'),
  user: 'customer@example.com',
  itemCount: 1,
  returnedUnits: 0,
  exchangedUnits: 0,
  hasOpenReturnRequest: false,
});

const buildGeneration = (
  text: string,
): Awaited<ReturnType<typeof generate>> => ({
  content: [{ type: 'text', text }],
  finishReason: { unified: 'stop', raw: undefined },
  usage: {
    inputTokens: {
      total: 1,
      noCache: 1,
      cacheRead: undefined,
      cacheWrite: undefined,
    },
    outputTokens: { total: 1, text: 1, reasoning: undefined },
  },
  warnings: [],
});

const mockAnswer = (answer: unknown) => {
  generate.mockResolvedValue(buildGeneration(JSON.stringify(answer)));
};

const getSentPrompt = () => {
  const prompt = generate.mock.calls[0]?.[0].prompt;
  return prompt ?? [];
};

const getInstructions = () => {
  const [systemMessage] = getSentPrompt();
  return systemMessage.role === 'system' ? systemMessage.content : '';
};

describe('ChatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(productService.getCatalog).mockResolvedValue([buildProduct()]);
    vi.mocked(appointmentService.getUpcomingAvailability).mockResolvedValue([
      {
        therapistId: 'therapist-1',
        therapistName: 'Alex',
        appointmentDate: '2026-12-21',
        hour: 10,
      },
    ]);
    vi.mocked(orderService.getAll).mockResolvedValue([buildOrder(1)]);
    mockAnswer({
      response: 'Here is the information.',
      recommendedProductIds: [],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('provides the catalog, availability and only the orders of the signed-in customer', async () => {
    await chatService.processChat(chatRequest, 'es', 'customer-1');

    expect(productService.getCatalog).toHaveBeenCalledWith('es');
    expect(orderService.getAll).toHaveBeenCalledWith({
      userId: 'customer-1',
      limit: 11,
    });
    const instructions = getInstructions();
    expect(instructions).toContain('Monday 2026-12-21: 10:00');
    expect(instructions).toContain('Order #order-1');
    expect(instructions).toContain('Esencia de Álamo');
    expect(instructions).toContain('in stock (12 units)');
    expect(instructions).toContain('These are all the orders');
  });

  test('gives the current date to the assistant for every message', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T19:05:00.000Z') });

    await chatService.processChat(chatRequest, 'es');

    expect(getInstructions()).toContain('It is now Wednesday 2026-12-23');
  });

  test('sends the history before the new message', async () => {
    await chatService.processChat(
      {
        message: 'And how much is it?',
        chatHistory: [
          { role: 'user', content: 'What helps with fear?' },
          { role: 'assistant', content: 'Aspen.' },
        ],
      },
      'en',
    );

    expect(
      getSentPrompt()
        .slice(1)
        .map(({ role }) => role),
    ).toEqual(['user', 'assistant', 'user']);
  });

  test('sends the ten latest orders and says that older ones exist', async () => {
    vi.mocked(orderService.getAll).mockResolvedValue(
      Array.from({ length: 11 }, (_, index) => buildOrder(index)),
    );

    await chatService.processChat(chatRequest, 'es', 'customer-1');

    const instructions = getInstructions();
    expect(instructions).toContain('Order #order-9');
    expect(instructions).not.toContain('Order #order-10');
    expect(instructions).toContain('The customer has older ones');
  });

  test('does not request or disclose orders for an anonymous visitor', async () => {
    await chatService.processChat(chatRequest, 'en');

    expect(orderService.getAll).not.toHaveBeenCalled();
    expect(getInstructions()).toContain('not signed in');
  });

  test('does not invent order data when the order lookup fails', async () => {
    vi.mocked(orderService.getAll).mockRejectedValue(
      new Error('Orders unavailable'),
    );

    await chatService.processChat(chatRequest, 'en', 'customer-1');

    expect(getInstructions()).toContain('customer order lookup failed');
  });

  test('continues without claiming availability when the appointment lookup fails', async () => {
    vi.mocked(appointmentService.getUpcomingAvailability).mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(chatService.processChat(chatRequest, 'en')).resolves.toEqual({
      response: 'Here is the information.',
      recommendedProducts: [],
    });
    expect(getInstructions()).toContain('The openings could not be loaded');
  });

  test('builds the recommended cards from the catalog and drops unknown and repeated ids', async () => {
    vi.mocked(productService.getCatalog).mockResolvedValue([
      buildProduct(),
      buildProduct({ id: 'product-2', name: 'Loto', stock: 0, category: null }),
    ]);
    mockAnswer({
      response: 'Te recomiendo estas opciones.',
      recommendedProductIds: ['product-2', 'made-up', 'product-1', 'product-2'],
    });

    const chatResponse = await chatService.processChat(chatRequest, 'es');

    expect(chatResponse.recommendedProducts).toEqual([
      {
        id: 'product-2',
        name: 'Loto',
        priceCents: 1_999,
        stock: 0,
        category: null,
      },
      {
        id: 'product-1',
        name: 'Esencia de Álamo',
        priceCents: 1_999,
        stock: 12,
        category: { name: 'Esencia Floral', slug: 'flower-essence' },
      },
    ]);
  });

  test('accepts an answer that only has recommended products', async () => {
    mockAnswer({ response: '', recommendedProductIds: ['product-1'] });

    const chatResponse = await chatService.processChat(chatRequest, 'es');

    expect(chatResponse.recommendedProducts).toHaveLength(1);
  });

  test.each([
    { response: ' ', recommendedProductIds: [] },
    { response: '', recommendedProductIds: ['made-up'] },
  ])(
    'throws ChatProcessingError when the answer has neither text nor products',
    async (answer) => {
      mockAnswer(answer);

      await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
        ChatProcessingError,
      );
    },
  );

  test('throws ProductFetchError when the product catalog cannot be loaded', async () => {
    vi.mocked(productService.getCatalog).mockRejectedValue(
      new Error('Catalog unavailable'),
    );

    await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
      ProductFetchError,
    );
    expect(generate).not.toHaveBeenCalled();
  });

  test('throws ChatProcessingError when the AI account has no credit left', async () => {
    generate.mockRejectedValue(
      new APICallError({
        message: 'Payment Required',
        url: 'https://example.com',
        requestBodyValues: {},
        statusCode: 402,
      }),
    );

    await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
      ChatProcessingError,
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });

  test('throws ChatProcessingError when the answer does not match the schema', async () => {
    generate.mockResolvedValue(buildGeneration('not a JSON answer'));

    await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
      ChatProcessingError,
    );
  });

  test('throws ChatProcessingError when the AI does not answer in 20 seconds', async () => {
    const timeout = new AbortController();
    const timeoutSpy = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(timeout.signal);
    generate.mockImplementation(
      ({ abortSignal }) =>
        new Promise((_resolve, reject) => {
          abortSignal?.addEventListener('abort', () =>
            reject(abortSignal.reason),
          );
        }),
    );

    const chatResponse = chatService.processChat(chatRequest, 'en');
    await vi.waitFor(() => expect(generate).toHaveBeenCalled());
    timeout.abort(new DOMException('The operation timed out', 'TimeoutError'));

    await expect(chatResponse).rejects.toThrow(ChatProcessingError);
    expect(timeoutSpy).toHaveBeenCalledWith(20_000);
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
