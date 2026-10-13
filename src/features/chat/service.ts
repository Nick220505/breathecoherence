import 'server-only';

import { generateText, Output } from 'ai';

import { model } from '@/lib/gemini';
import { productService } from '@/features/products/service';

import { ChatProcessingError, ProductFetchError } from './errors';
import { createSystemPrompt } from './prompts';
import {
  chatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from './validators';

export const chatService = {
  async processChat(
    { message, chatHistory }: ChatRequest,
    locale: string,
  ): Promise<ChatResponse> {
    let products;
    try {
      products = await productService.getSummaries(locale);
    } catch (error) {
      console.error('Error fetching products for chat:', error);
      throw new ProductFetchError();
    }

    try {
      const { output } = await generateText({
        model,
        system: createSystemPrompt(products),
        messages: [...chatHistory, { role: 'user', content: message }],
        output: Output.object({ schema: chatResponseSchema }),
      });

      return output;
    } catch (error) {
      console.error('Error processing chat:', error);
      throw new ChatProcessingError();
    }
  },
};
