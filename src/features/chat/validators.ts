import { z } from 'zod';

import { productSummarySchema } from '@/features/products/validators';

const chatHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(2000),
});

export const chatRequestSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(1000),
  chatHistory: z.array(chatHistoryMessageSchema).max(20),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

export const chatMessageFormSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1000),
});

export type ChatMessageForm = z.infer<typeof chatMessageFormSchema>;

export const chatResponseSchema = z.object({
  response: z.string(),
  recommendedProducts: z.array(productSummarySchema),
});

export type ChatResponse = z.infer<typeof chatResponseSchema>;
