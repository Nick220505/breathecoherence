import 'server-only';

import { generateText, Output } from 'ai';

import { model } from '@/lib/gemini';
import type { Locale } from '@/i18n/routing';
import { productService } from '@/features/products/service';

import { createSystemPrompt } from './prompts';
import {
  chatResponseSchema,
  type ChatHistoryMessage,
  type ChatResponse,
} from './validators';

export const chatService = {
  async processChat(
    message: string,
    chatHistory: ChatHistoryMessage[],
    locale: Locale,
  ): Promise<ChatResponse> {
    try {
      const products = await productService.getSummaries(locale);

      const { output } = await generateText({
        model,
        system: createSystemPrompt(products),
        messages: [
          ...chatHistory,
          {
            role: 'user',
            content: message,
          },
        ],
        output: Output.object({
          schema: chatResponseSchema,
        }),
      });

      return output;
    } catch (error) {
      console.error('Error processing chat:', error);
      return {
        response:
          "I apologize, but I'm having trouble processing your request at the moment. Please try again later.",
        recommendedProducts: [],
      };
    }
  },
};
