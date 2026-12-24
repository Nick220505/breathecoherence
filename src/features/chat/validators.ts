import { z } from 'zod';

import {
  MAX_HISTORY_MESSAGE_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_MESSAGE_LENGTH,
} from './constants';

export const chatMessageFormSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(MAX_MESSAGE_LENGTH),
});

export type ChatMessageForm = z.infer<typeof chatMessageFormSchema>;

const chatHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(MAX_HISTORY_MESSAGE_LENGTH),
});

export const chatRequestSchema = chatMessageFormSchema.extend({
  chatHistory: z.array(chatHistoryMessageSchema).max(MAX_HISTORY_MESSAGES),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatAnswerSchema = z.object({
  response: z.string().trim(),
  recommendedProductIds: z.array(z.string()),
});

export type ChatAnswer = z.infer<typeof chatAnswerSchema>;
