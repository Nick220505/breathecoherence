import { generateText } from 'ai';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';

import { ChatProcessingError, ProductFetchError } from './errors';
import { chatService } from './service';

vi.mock('server-only', () => ({}));
vi.mock('ai', () => ({
  generateText: vi.fn(),
  Output: {
    object: vi.fn(({ schema }: { schema: unknown }) => ({ schema })),
  },
}));
vi.mock('@/lib/gemini', () => ({ model: 'test-model' }));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { getUpcomingAvailability: vi.fn() },
}));
vi.mock('@/features/orders/service', () => ({
  orderService: { getAll: vi.fn() },
}));
vi.mock('@/features/products/service', () => ({
  productService: { getSummaries: vi.fn() },
}));

const chatRequest = {
  message: 'Can you help me?',
  chatHistory: [],
};

const availableAppointments = [
  {
    therapistId: 'therapist-1',
    therapistName: 'Alex',
    appointmentDate: '2026-12-21',
    hour: 10,
  },
];

const products = [
  {
    id: 'product-1',
    name: 'Rose Quartz Pendant',
    priceCents: 2_500,
    imageBase64: null,
    category: { name: 'Sacred Geometry' },
  },
];

describe('ChatService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(productService.getSummaries).mockResolvedValue(products as never);
    vi.mocked(appointmentService.getUpcomingAvailability).mockResolvedValue(
      availableAppointments,
    );
    vi.mocked(orderService.getAll).mockResolvedValue([
      {
        id: 'order-1',
        totalCents: 5_000,
        status: 'SHIPPED',
        paymentMethod: 'CARD',
        createdAt: new Date('2026-12-01T12:00:00.000Z'),
        user: 'customer@example.com',
        itemCount: 1,
      },
    ] as never);
    vi.mocked(generateText).mockResolvedValue({
      output: { response: 'Here is the information.', recommendedProducts: [] },
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('provides current availability and only the authenticated customer orders to the AI', async () => {
    await chatService.processChat(chatRequest, 'es', 'customer-1');

    expect(orderService.getAll).toHaveBeenCalledWith({
      userId: 'customer-1',
      limit: 10,
    });
    expect(generateText).toHaveBeenCalledWith(
      expect.objectContaining({
        instructions: expect.stringContaining('2026-12-21'),
        timeout: { totalMs: 20_000 },
      }),
    );
    const generationOptions = vi.mocked(generateText).mock.calls[0]?.[0];
    expect(generationOptions?.instructions).toContain('order-1');
    expect(generationOptions?.instructions).toContain('SHIPPED');
    expect(generationOptions?.instructions).toContain('Rose Quartz Pendant');
  });

  test('does not request or disclose orders for an anonymous visitor', async () => {
    await chatService.processChat(chatRequest, 'en');

    expect(orderService.getAll).not.toHaveBeenCalled();
    const generationOptions = vi.mocked(generateText).mock.calls[0]?.[0];
    expect(generationOptions?.instructions).toContain('not signed in');
  });

  test('does not invent order data when the authenticated order lookup fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(orderService.getAll).mockRejectedValue(
      new Error('Orders unavailable'),
    );

    await chatService.processChat(chatRequest, 'en', 'customer-1');

    const generationOptions = vi.mocked(generateText).mock.calls[0]?.[0];
    expect(generationOptions?.instructions).toContain(
      'customer order lookup failed',
    );
  });

  test('continues chat without claiming availability when the appointment lookup fails', async () => {
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    vi.mocked(appointmentService.getUpcomingAvailability).mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(chatService.processChat(chatRequest, 'en')).resolves.toEqual({
      response: 'Here is the information.',
      recommendedProducts: [],
    });

    const generationOptions = vi.mocked(generateText).mock.calls[0]?.[0];
    expect(generationOptions?.instructions).toContain(
      'Live appointment availability could not be loaded',
    );
    consoleErrorSpy.mockRestore();
  });

  test('throws ProductFetchError when the product catalog cannot be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(productService.getSummaries).mockRejectedValue(
      new Error('Catalog unavailable'),
    );

    await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
      ProductFetchError,
    );
    expect(generateText).not.toHaveBeenCalled();
  });

  test('throws ChatProcessingError when the AI provider fails or times out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(generateText).mockRejectedValue(new Error('Request timed out'));

    await expect(chatService.processChat(chatRequest, 'en')).rejects.toThrow(
      ChatProcessingError,
    );
  });
});
