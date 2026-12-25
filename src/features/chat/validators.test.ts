import { describe, expect, test } from 'vitest';

import {
  chatAnswerSchema,
  chatRequestSchema,
  type ChatAnswer,
  type ChatRequest,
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
        expect(result.error.issues[0]?.path).toContain('message');
      }
    });

    test('rejects a message with only spaces', () => {
      const result = chatRequestSchema.safeParse({
        ...validData,
        message: '   ',
      });

      expect(result.success).toBe(false);
    });

    test('rejects message longer than 1000 characters', () => {
      const longMessage = 'a'.repeat(1001);
      const result = chatRequestSchema.safeParse({
        ...validData,
        message: longMessage,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('message');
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
        expect(result.error.issues[0]?.path).toContain('chatHistory');
      }
    });

    test('rejects invalid role in chat history', () => {
      const result = chatRequestSchema.safeParse({
        ...validData,
        chatHistory: [{ role: 'invalid', content: 'message' }],
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.path).toContain('chatHistory');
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
        expect(result.error.issues[0]?.path).toContain('chatHistory');
      }
    });
  });

  describe('chatAnswerSchema', () => {
    test('accepts a text with recommended product ids', () => {
      const answer: ChatAnswer = {
        response: 'Here are some products',
        recommendedProductIds: ['prod-1'],
      };

      expect(chatAnswerSchema.parse(answer)).toEqual(answer);
    });

    test('trims a blank text so that it counts as empty', () => {
      const answer = chatAnswerSchema.parse({
        response: ' \n ',
        recommendedProductIds: [],
      });

      expect(answer.response).toBe('');
    });

    test('requires the recommended product ids', () => {
      const result = chatAnswerSchema.safeParse({ response: 'Hello' });

      expect(result.success).toBe(false);
    });
  });
});
