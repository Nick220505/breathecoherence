import { z } from 'zod';

import { productSummarySchema } from '@/features/products/validators';

export const chatHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
});

export type ChatHistoryMessage = z.infer<typeof chatHistoryMessageSchema>;

export const chatRequestSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty'),
  chatHistory: z.array(chatHistoryMessageSchema),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatResponseSchema = z.object({
  response: z.string(),
  recommendedProducts: z.array(productSummarySchema),
});

export type ChatResponse = z.infer<typeof chatResponseSchema>;
