import 'server-only';

import { generateText, Output } from 'ai';

import { appointmentService } from '@/features/appointments/service';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import { model } from '@/lib/gemini';

import { ChatProcessingError, ProductFetchError } from './errors';
import { createSystemPrompt } from './prompts';
import type { ChatContext } from './types';
import {
  chatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from './validators';

export const chatService = {
  async processChat(
    { message, chatHistory }: ChatRequest,
    locale: string,
    customerId?: string,
  ): Promise<ChatResponse> {
    let products;
    try {
      products = await productService.getSummaries(locale);
    } catch (error) {
      console.error('Error fetching products for chat:', error);
      throw new ProductFetchError();
    }

    const [availableAppointments, customerOrders] = await Promise.all([
      appointmentService.getUpcomingAvailability().catch((error: unknown) => {
        console.error(
          'Error fetching appointment availability for chat:',
          error,
        );
        return null;
      }),
      customerId
        ? orderService
            .getAll({ userId: customerId, limit: 10 })
            .then((orders) =>
              orders.map(({ id, status, paymentMethod, createdAt }) => ({
                id,
                status,
                paymentMethod,
                createdAt: createdAt.toISOString(),
              })),
            )
            .catch((error: unknown) => {
              console.error('Error fetching customer orders for chat:', error);
              return null;
            })
        : Promise.resolve(null),
    ]);
    const chatContext: ChatContext = {
      availableAppointments,
      customerOrders,
      isAuthenticatedCustomer: customerId !== undefined,
    };

    try {
      const { output } = await generateText({
        model,
        instructions: createSystemPrompt(products, locale, chatContext),
        messages: [...chatHistory, { role: 'user', content: message }],
        output: Output.object({ schema: chatResponseSchema }),
        timeout: { totalMs: 20_000 },
      });

      return output;
    } catch (error) {
      console.error('Error processing chat:', error);
      throw new ChatProcessingError();
    }
  },
};
