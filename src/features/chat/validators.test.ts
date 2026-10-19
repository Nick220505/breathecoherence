import { describe, expect, test } from 'vitest';

import {
  chatRequestSchema,
  chatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from './validators';

describe('Chat Validators', () => {
  describe('chatRequestSchema', () => {
    const validData: ChatRequest = {
      message: 'Show me some products',
      chatHistory: [],
    };

    test('accepts valid chat request', () => {
      const result = chatRequestSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts chat request with history', () => {
      const dataWithHistory: ChatRequest = {
        message: 'More details',
        chatHistory: [
          { role: 'user', content: 'Show me products' },
          { role: 'assistant', content: 'Here are some products' },
        ],
      };
      const result = chatRequestSchema.safeParse(dataWithHistory);
      expect(result.success).toBe(true);
    });

    test('rejects empty message', () => {
      const result = chatRequestSchema.safeParse({
        ...validData,
        message: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('message');
      }
    });

    test('rejects message longer than 1000 characters', () => {
      const longMessage = 'a'.repeat(1001);
      const result = chatRequestSchema.safeParse({
        ...validData,
        message: longMessage,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('message');
      }
    });

    test('rejects chat history longer than 20 messages', () => {
      const longHistory = Array(21).fill({
        role: 'user',
        content: 'message',
      });
      const result = chatRequestSchema.safeParse({
        ...validData,
        chatHistory: longHistory,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('chatHistory');
      }
    });

    test('rejects invalid role in chat history', () => {
      const result = chatRequestSchema.safeParse({
        ...validData,
        chatHistory: [{ role: 'invalid', content: 'message' }],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('chatHistory');
      }
    });

    test('rejects message in history longer than 2000 characters', () => {
      const longContent = 'a'.repeat(2001);
      const result = chatRequestSchema.safeParse({
        ...validData,
        chatHistory: [{ role: 'user', content: longContent }],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('chatHistory');
      }
    });
  });

  describe('chatResponseSchema', () => {
    const validData: ChatResponse = {
      response: 'Here are some product recommendations',
      recommendedProducts: [],
    };

    test('accepts valid chat response', () => {
      const result = chatResponseSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(validData);
      }
    });

    test('accepts response with recommended products', () => {
      const dataWithProducts: ChatResponse = {
        response: 'Here are some products',
        recommendedProducts: [
          {
            id: 'prod-1',
            name: 'Product 1',
            priceCents: 10_000,
            imageBase64: null,
            category: { name: 'Electronics' },
          },
        ],
      };
      const result = chatResponseSchema.safeParse(dataWithProducts);
      expect(result.success).toBe(true);
    });

    test('accepts empty response string', () => {
      const result = chatResponseSchema.safeParse({
        ...validData,
        response: '',
      });
      expect(result.success).toBe(true);
    });

    test('requires recommendedProducts to be an array', () => {
      const result = chatResponseSchema.safeParse({
        ...validData,
        recommendedProducts: null,
      });
      expect(result.success).toBe(false);
    });
  });
});
