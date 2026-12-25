import 'server-only';

import { generateText, Output } from 'ai';
import type { Locale } from 'next-intl';

import { appointmentService } from '@/features/appointments/service';
import type { AvailableAppointmentSlot } from '@/features/appointments/types';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import type { CatalogProduct } from '@/features/products/types';
import { reportError } from '@/lib/error-alerts';
import { model } from '@/lib/gemini';

import { MAX_ORDERS_IN_PROMPT } from './constants';
import { ChatProcessingError, ProductFetchError } from './errors';
import { createSystemPrompt } from './prompts';
import type {
  ChatCustomerOrders,
  ChatResponse,
  RecommendedProduct,
} from './types';
import {
  chatAnswerSchema,
  type ChatAnswer,
  type ChatRequest,
} from './validators';

const getCatalog = async (locale: Locale): Promise<CatalogProduct[]> => {
  try {
    const products = await productService.getCatalog(locale);
    return products;
  } catch (error) {
    reportError('Error fetching products for chat:', error);
    throw new ProductFetchError();
  }
};

const getAvailableAppointments = async (): Promise<
  AvailableAppointmentSlot[] | null
> => {
  try {
    const availableAppointments =
      await appointmentService.getUpcomingAvailability();
    return availableAppointments;
  } catch (error) {
    reportError('Error fetching appointment availability for chat:', error);
    return null;
  }
};

const getCustomerOrders = async (
  customerId: string | undefined,
): Promise<ChatCustomerOrders | null> => {
  if (!customerId) return null;

  try {
    const orders = await orderService.getAll({
      userId: customerId,
      limit: MAX_ORDERS_IN_PROMPT + 1,
    });
    return {
      latest: orders.slice(0, MAX_ORDERS_IN_PROMPT),
      hasOlderOrders: orders.length > MAX_ORDERS_IN_PROMPT,
    };
  } catch (error) {
    reportError('Error fetching customer orders for chat:', error);
    return null;
  }
};

const getRecommendedProducts = (
  recommendedProductIds: string[],
  products: CatalogProduct[],
): RecommendedProduct[] =>
  [...new Set(recommendedProductIds)].flatMap((recommendedId) => {
    const product = products.find(({ id }) => id === recommendedId);
    if (!product) return [];

    const { id, name, priceCents, stock, category } = product;
    return [
      {
        id,
        name,
        priceCents,
        stock,
        category: category && {
          name: category.name,
          slug: category.slug,
        },
      },
    ];
  });

export const chatService = {
  async processChat(
    { message, chatHistory }: ChatRequest,
    locale: Locale,
    customerId?: string,
  ): Promise<ChatResponse> {
    const [products, availableAppointments, customerOrders] = await Promise.all(
      [
        getCatalog(locale),
        getAvailableAppointments(),
        getCustomerOrders(customerId),
      ],
    );

    let answer: ChatAnswer;
    try {
      const { output } = await generateText({
        model,
        instructions: createSystemPrompt({
          locale,
          now: new Date(),
          products,
          availableAppointments,
          isAuthenticatedCustomer: customerId !== undefined,
          customerOrders,
        }),
        messages: [...chatHistory, { role: 'user', content: message }],
        output: Output.object({ schema: chatAnswerSchema }),
        timeout: { totalMs: 20_000 },
      });
      answer = output;
    } catch (error) {
      reportError('Error processing chat:', error);
      throw new ChatProcessingError();
    }

    const { response, recommendedProductIds } = answer;
    const recommendedProducts = getRecommendedProducts(
      recommendedProductIds,
      products,
    );
    if (!response && recommendedProducts.length === 0)
      throw new ChatProcessingError();

    return { response, recommendedProducts };
  },
};
