import 'server-only';

import { createHmac } from 'node:crypto';
import { isIPv6 } from 'node:net';

import { Output, streamText } from 'ai';
import type { Locale } from 'next-intl';

import { appointmentService } from '@/features/appointments/service';
import type { AvailableAppointmentSlot } from '@/features/appointments/types';
import { orderService } from '@/features/orders/service';
import { productService } from '@/features/products/service';
import type { CatalogProduct } from '@/features/products/types';
import { reportError } from '@/lib/error-alerts';
import { model } from '@/lib/gemini';

import {
  MAX_ORDERS_IN_PROMPT,
  MAX_STORE_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_DAY,
  MAX_VISITOR_MESSAGES_PER_HOUR,
} from './constants';
import {
  ChatDailyLimitError,
  ChatProcessingError,
  ChatVisitorDailyLimitError,
  ChatVisitorLimitError,
  ProductFetchError,
} from './errors';
import { createSystemPrompt } from './prompts';
import { chatRepository } from './repository';
import type {
  ChatCustomerOrders,
  ChatEvent,
  ChatVisitor,
  RecommendedProduct,
} from './types';
import {
  chatAnswerSchema,
  type ChatAnswer,
  type ChatRequest,
} from './validators';

const HOUR_IN_MILLISECONDS = 60 * 60 * 1_000;
const DAY_IN_MILLISECONDS = 24 * HOUR_IN_MILLISECONDS;
const WHOLE_STORE = 'store';

const IPV6_NETWORK_GROUPS = 4;

/** One IPv6 customer owns a whole /64 network, so its addresses count as one. */
const getNetwork = (ipAddress: string): string => {
  if (!isIPv6(ipAddress) || ipAddress.includes('.')) return ipAddress;

  const [start, end] = ipAddress.toLowerCase().split('::');
  const startGroups = start ? start.split(':') : [];
  const endGroups = end ? end.split(':') : [];
  const missingGroups = Array.from(
    { length: 8 - startGroups.length - endGroups.length },
    () => '0',
  );
  return [...startGroups, ...missingGroups, ...endGroups]
    .slice(0, IPV6_NETWORK_GROUPS)
    .map((group) => Number.parseInt(group, 16).toString(16))
    .join(':');
};

const getSender = ({ userId, ipAddress }: ChatVisitor): string => {
  if (userId) return `user:${userId}`;

  const addressHash = createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? '')
    .update(getNetwork(ipAddress))
    .digest('hex');
  return `visitor:${addressHash}`;
};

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

    const { id, name, priceCents, stock, imageUrl, category } = product;
    return [
      {
        id,
        name,
        priceCents,
        stock,
        imageUrl,
        category: category && {
          name: category.name,
          slug: category.slug,
        },
      },
    ];
  });

export const chatService = {
  async enforceUsageLimits(visitor: ChatVisitor): Promise<void> {
    const now = new Date();
    const yesterday = new Date(now.getTime() - DAY_IN_MILLISECONDS);
    const sender = getSender(visitor);
    const hourlyMessageCount = await chatRepository.recordMessage({
      sender,
      now,
      periodStart: new Date(now.getTime() - HOUR_IN_MILLISECONDS),
    });
    if (hourlyMessageCount > MAX_VISITOR_MESSAGES_PER_HOUR)
      throw new ChatVisitorLimitError();

    const dailyMessageCount = await chatRepository.recordMessage({
      sender: `${sender}:day`,
      now,
      periodStart: yesterday,
    });
    if (dailyMessageCount > MAX_VISITOR_MESSAGES_PER_DAY)
      throw new ChatVisitorDailyLimitError();

    const storeMessageCount = await chatRepository.recordMessage({
      sender: WHOLE_STORE,
      now,
      periodStart: yesterday,
    });
    if (storeMessageCount === 1)
      await chatRepository.deleteUsageBefore(yesterday);
    if (storeMessageCount > MAX_STORE_MESSAGES_PER_DAY)
      throw new ChatDailyLimitError();
  },

  /** Fails before the first event unless the assistant already said something. */
  async *processChat(
    { message, chatHistory }: ChatRequest,
    locale: Locale,
    visitor: ChatVisitor,
  ): AsyncGenerator<ChatEvent, void> {
    await this.enforceUsageLimits(visitor);

    const { customerId } = visitor;
    const [products, availableAppointments, customerOrders] = await Promise.all(
      [
        getCatalog(locale),
        getAvailableAppointments(),
        getCustomerOrders(customerId),
      ],
    );

    let answer: ChatAnswer;
    let modelError: unknown;
    try {
      const result = streamText({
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
        onError: ({ error }) => {
          modelError = error;
        },
      });
      let sentLength = 0;
      for await (const { response = '' } of result.partialOutputStream) {
        const text = response.trimStart().slice(sentLength);
        if (!text) continue;

        sentLength += text.length;
        yield { type: 'text', text };
      }
      answer = await result.output;
    } catch (error) {
      reportError('Error processing chat:', modelError ?? error);
      throw new ChatProcessingError();
    }

    const { response, recommendedProductIds } = answer;
    const recommendedProducts = getRecommendedProducts(
      recommendedProductIds,
      products,
    );
    if (!response && recommendedProducts.length === 0)
      throw new ChatProcessingError();

    yield { type: 'answer', answer: { response, recommendedProducts } };
  },
};
