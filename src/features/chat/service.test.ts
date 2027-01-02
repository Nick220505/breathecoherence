import { APICallError, simulateReadableStream } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import { orderService } from '@/features/orders/service';
import type { OrderWithUser } from '@/features/orders/types';
import { productService } from '@/features/products/service';
import type { CatalogProduct } from '@/features/products/types';
import { reportError } from '@/lib/error-alerts';

import {
  MAX_STORE_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_HOUR,
} from './constants';
import {
  ChatDailyLimitError,
  ChatProcessingError,
  ChatVisitorDailyLimitError,
  ChatVisitorLimitError,
  ProductFetchError,
} from './errors';
import { chatRepository } from './repository';
import { chatService } from './service';
import type { ChatEvent } from './types';

const { generate } = vi.hoisted(() => ({
  generate: vi.fn<MockLanguageModelV4['doStream']>(),
}));

vi.mock('server-only', () => ({}));
vi.mock('./repository', () => ({
  chatRepository: { recordMessage: vi.fn(), deleteUsageBefore: vi.fn() },
}));
vi.mock('@/lib/error-alerts', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/gemini', () => ({
  model: new MockLanguageModelV4({
    doStream: (options) => generate(options),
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

const visitor = { ipAddress: '203.0.113.7' };
const customer = {
  ...visitor,
  userId: 'customer-1',
  customerId: 'customer-1',
};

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
  imageUrl: null,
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

type Generation = Awaited<ReturnType<typeof generate>>;
type GenerationPart =
  Generation['stream'] extends ReadableStream<infer Part> ? Part : never;

const buildGeneration = (
  pieces: string[],
  lastPart: GenerationPart = {
    type: 'finish',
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
  },
): Generation => ({
  stream: simulateReadableStream<GenerationPart>({
    chunks: [
      { type: 'text-start', id: 'answer' },
      ...pieces.map((delta) => ({
        type: 'text-delta' as const,
        id: 'answer',
        delta,
      })),
      { type: 'text-end', id: 'answer' },
      lastPart,
    ],
    initialDelayInMs: null,
    chunkDelayInMs: null,
  }),
});

const mockAnswer = (answer: unknown) => {
  generate.mockImplementation(async () =>
    buildGeneration([JSON.stringify(answer)]),
  );
};

const ask = async (
  ...request: Parameters<typeof chatService.processChat>
): Promise<ChatEvent[]> => {
  const events: ChatEvent[] = [];
  for await (const event of chatService.processChat(...request))
    events.push(event);
  return events;
};

const getAnswer = (events: ChatEvent[]) => {
  const lastEvent = events.at(-1);
  return lastEvent?.type === 'answer' ? lastEvent.answer : undefined;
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
    vi.mocked(chatRepository.recordMessage).mockResolvedValue(2);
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
    await ask(chatRequest, 'es', customer);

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

    await ask(chatRequest, 'es', visitor);

    expect(getInstructions()).toContain('It is now Wednesday 2026-12-23');
  });

  test('sends the history before the new message', async () => {
    await ask(
      {
        message: 'And how much is it?',
        chatHistory: [
          { role: 'user', content: 'What helps with fear?' },
          { role: 'assistant', content: 'Aspen.' },
        ],
      },
      'en',
      visitor,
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

    await ask(chatRequest, 'es', customer);

    const instructions = getInstructions();
    expect(instructions).toContain('Order #order-9');
    expect(instructions).not.toContain('Order #order-10');
    expect(instructions).toContain('The customer has older ones');
  });

  test('does not request or disclose orders for an anonymous visitor', async () => {
    await ask(chatRequest, 'en', visitor);

    expect(orderService.getAll).not.toHaveBeenCalled();
    expect(getInstructions()).toContain('not signed in');
  });

  test('does not invent order data when the order lookup fails', async () => {
    vi.mocked(orderService.getAll).mockRejectedValue(
      new Error('Orders unavailable'),
    );

    await ask(chatRequest, 'en', customer);

    expect(getInstructions()).toContain('customer order lookup failed');
  });

  test('continues without claiming availability when the appointment lookup fails', async () => {
    vi.mocked(appointmentService.getUpcomingAvailability).mockRejectedValue(
      new Error('Database unavailable'),
    );

    const events = await ask(chatRequest, 'en', visitor);

    expect(getAnswer(events)).toEqual({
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

    const events = await ask(chatRequest, 'es', visitor);

    expect(getAnswer(events)?.recommendedProducts).toEqual([
      {
        id: 'product-2',
        name: 'Loto',
        priceCents: 1_999,
        stock: 0,
        imageUrl: null,
        category: null,
      },
      {
        id: 'product-1',
        name: 'Esencia de Álamo',
        priceCents: 1_999,
        stock: 12,
        imageUrl: null,
        category: { name: 'Esencia Floral', slug: 'flower-essence' },
      },
    ]);
  });

  test('sends the text while the assistant writes it, before the whole answer', async () => {
    generate.mockResolvedValue(
      buildGeneration([
        '{"response":" As',
        'pen helps',
        ' with fear. ","recommended',
        'ProductIds":["product-1"]}',
      ]),
    );

    const events = await ask(chatRequest, 'en', visitor);

    const pieces = events.flatMap((event) =>
      event.type === 'text' ? [event.text] : [],
    );
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join('')).toBe('Aspen helps with fear. ');
    expect(getAnswer(events)).toEqual({
      response: 'Aspen helps with fear.',
      recommendedProducts: [expect.objectContaining({ id: 'product-1' })],
    });
  });

  test('throws ChatProcessingError when the answer stops halfway', async () => {
    const outage = new Error('Connection lost');
    generate.mockResolvedValue(
      buildGeneration(['{"response":"Aspen hel'], {
        type: 'error',
        error: outage,
      }),
    );

    const events = chatService.processChat(chatRequest, 'en', visitor);

    await expect(events.next()).resolves.toEqual({
      done: false,
      value: { type: 'text', text: 'Aspen hel' },
    });
    await expect(events.next()).rejects.toThrow(ChatProcessingError);
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      'Error processing chat:',
      outage,
    );
  });

  test('accepts an answer that only has recommended products', async () => {
    mockAnswer({ response: '', recommendedProductIds: ['product-1'] });

    const events = await ask(chatRequest, 'es', visitor);

    expect(events).toHaveLength(1);
    expect(getAnswer(events)?.recommendedProducts).toHaveLength(1);
  });

  test.each([
    { response: ' ', recommendedProductIds: [] },
    { response: '', recommendedProductIds: ['made-up'] },
  ])(
    'throws ChatProcessingError when the answer has neither text nor products',
    async (answer) => {
      mockAnswer(answer);

      await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
        ChatProcessingError,
      );
    },
  );

  test('throws ProductFetchError when the product catalog cannot be loaded', async () => {
    vi.mocked(productService.getCatalog).mockRejectedValue(
      new Error('Catalog unavailable'),
    );

    await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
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

    await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
      ChatProcessingError,
    );
    expect(generate).toHaveBeenCalledTimes(1);
  });

  test('throws ChatProcessingError when the answer does not match the schema', async () => {
    generate.mockResolvedValue(buildGeneration(['not a JSON answer']));

    await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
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

    const chatResponse = ask(chatRequest, 'en', visitor);
    await vi.waitFor(() => expect(generate).toHaveBeenCalled());
    timeout.abort(new DOMException('The operation timed out', 'TimeoutError'));

    await expect(chatResponse).rejects.toThrow(ChatProcessingError);
    expect(timeoutSpy).toHaveBeenCalledWith(20_000);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  describe('usage limits', () => {
    const getSenders = () =>
      vi
        .mocked(chatRepository.recordMessage)
        .mock.calls.map(([{ sender }]) => sender);

    test('counts a signed-in person by account and never stores an address', async () => {
      await ask(chatRequest, 'en', customer);
      await ask(chatRequest, 'en', visitor);

      const [personSender, , , visitorSender] = getSenders();
      expect(personSender).toBe('user:customer-1');
      expect(visitorSender).toMatch(/^visitor:[0-9a-f]{64}$/);
    });

    test('answers the last message allowed and refuses the next one', async () => {
      vi.mocked(chatRepository.recordMessage)
        .mockResolvedValueOnce(MAX_VISITOR_MESSAGES_PER_HOUR)
        .mockResolvedValueOnce(MAX_VISITOR_MESSAGES_PER_DAY)
        .mockResolvedValueOnce(MAX_STORE_MESSAGES_PER_DAY)
        .mockResolvedValueOnce(MAX_VISITOR_MESSAGES_PER_HOUR + 1);

      await ask(chatRequest, 'en', visitor);
      await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
        ChatVisitorLimitError,
      );

      expect(generate).toHaveBeenCalledTimes(1);
      expect(getSenders()).toHaveLength(4);
    });

    test('refuses a visitor who reaches the daily limit', async () => {
      vi.mocked(chatRepository.recordMessage)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(MAX_VISITOR_MESSAGES_PER_DAY + 1);

      await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
        ChatVisitorDailyLimitError,
      );
      expect(generate).not.toHaveBeenCalled();
      expect(getSenders()).toHaveLength(2);
    });

    test.each([
      ['2001:db8:1:2:aaaa::1', '2001:DB8:1:2::9', true],
      ['2001:db8:1:2::1', '2001:db8:1:3::1', false],
      ['2001:db8::1', '2001:db8:0:0:5::', true],
      ['::ffff:192.0.2.1', '::ffff:192.0.2.2', false],
      ['192.0.2.1', '192.0.2.2', false],
    ])(
      'counts %s and %s as the same visitor: %s',
      async (firstAddress, secondAddress, isSameVisitor) => {
        for (const ipAddress of [firstAddress, secondAddress])
          await ask(chatRequest, 'en', {
            ...visitor,
            ipAddress,
          });

        const senders = getSenders().filter((sender) =>
          /^visitor:[0-9a-f]{64}$/.test(sender),
        );
        expect(senders).toHaveLength(2);
        expect(senders[0] === senders[1]).toBe(isSameVisitor);
      },
    );

    test('stops paying for answers when the store reaches its daily limit', async () => {
      vi.mocked(chatRepository.recordMessage)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(MAX_STORE_MESSAGES_PER_DAY + 1);

      await expect(ask(chatRequest, 'en', visitor)).rejects.toThrow(
        ChatDailyLimitError,
      );
      expect(generate).not.toHaveBeenCalled();
    });

    test('deletes old counters once a day', async () => {
      vi.mocked(chatRepository.recordMessage)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(1);
      await ask(chatRequest, 'en', visitor);
      await ask(chatRequest, 'en', visitor);

      expect(chatRepository.deleteUsageBefore).toHaveBeenCalledTimes(1);
    });
  });
});
