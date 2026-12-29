import 'server-only';

import type { Locale } from 'next-intl';

import { activityService } from '@/features/activity/service';
import { orderService } from '@/features/orders/service';
import type { LocalizedOrder } from '@/features/orders/types';
import { refundService } from '@/features/refunds/service';

import {
  ReturnQuantityExceededError,
  ReturnRequestAlreadyExistsError,
  ReturnRequestAlreadyResolvedError,
  ReturnRequestNotAllowedError,
  ReturnRequestNotFoundError,
} from './errors';
import { getRefundCents } from './refund-amount';
import { returnRepository } from './repository';
import type {
  CreateReturnRequestInput,
  CustomerReturnRequest,
  LocalizedReturnRequest,
  OrderDetails,
  OrderReturnRequest,
  OrderReturns,
  PendingReturnRequest,
  ResolvedReturnRequest,
} from './types';
import type { DecideReturnRequest } from './validators';

export const returnService = {
  async getForUser(
    userId: string,
    locale: Locale,
  ): Promise<CustomerReturnRequest[]> {
    const returnRequests = await returnRepository.findByRequester(userId);
    const localizedRequests = await addRequestedItems(returnRequests, locale);
    return localizedRequests;
  },

  async getPending(locale: Locale): Promise<PendingReturnRequest[]> {
    const returnRequests = await returnRepository.findPending();
    const localizedRequests = await addRequestedItems(returnRequests, locale);
    const requestsWithRefund = await addRefundAmounts(localizedRequests);
    return requestsWithRefund;
  },

  async getOrderDetails(
    id: string,
    locale: Locale,
    userId?: string,
  ): Promise<OrderDetails> {
    const order = await orderService.getLocalizedById(id, locale, userId);
    const { requests, refunds } = await this.getByOrder(order, locale);
    return {
      ...order,
      returnRequests: requests,
      refunds: userId
        ? refunds.map((refund) => ({ ...refund, failureReason: null }))
        : refunds,
    };
  },

  async getByOrder(
    { id: orderId, userId, status, items }: LocalizedOrder,
    locale: Locale,
  ): Promise<OrderReturns> {
    const [returnRequests, returnedUnits, refunds] = await Promise.all([
      returnRepository.findByOrder({
        orderId,
        requesterId: userId,
      }),
      returnRepository.findReturnedUnits(orderId),
      refundService.getByOrder(orderId),
    ]);
    const requests = await addRequestedItems(returnRequests, locale);

    const canRequest =
      (status === 'PAID' || status === 'SHIPPED') &&
      requests.every((request) => request.status !== 'REQUESTED');
    const returnableItems = canRequest
      ? items
          .map((item) => ({
            orderItemId: item.id,
            productName: item.productName,
            essenceNames: item.essenceNames,
            base: item.base,
            availableQuantity:
              item.quantity - (returnedUnits.get(item.id) ?? 0),
          }))
          .filter((item) => item.availableQuantity > 0)
      : [];

    return { requests, refunds, returnableItems };
  },

  async create(data: CreateReturnRequestInput): Promise<OrderReturnRequest> {
    await orderService.getById(data.orderId, data.requesterId);

    const creation = await returnRepository.create(data);
    switch (creation.outcome) {
      case 'not-allowed':
        throw new ReturnRequestNotAllowedError();
      case 'already-requested':
        throw new ReturnRequestAlreadyExistsError();
      case 'quantity-exceeded':
        throw new ReturnQuantityExceededError();
      case 'created':
        return creation.returnRequest;
    }
  },

  async resolve(
    id: string,
    reviewerId: string,
    { status }: DecideReturnRequest,
  ): Promise<ResolvedReturnRequest> {
    const reviewedRequest = await returnRepository.resolve({
      id,
      reviewerId,
      status,
    });
    if (reviewedRequest) {
      const { refundId, ...returnRequest } = reviewedRequest;
      await activityService.record({
        action: 'RETURN_REVIEWED',
        staffId: reviewerId,
        entityId: returnRequest.orderId,
        newValue: status,
      });
      const refund = refundId ? await refundService.send(refundId) : null;
      return { ...returnRequest, refund };
    }

    const existingRequest = await returnRepository.findById(id);
    if (!existingRequest) throw new ReturnRequestNotFoundError();
    throw new ReturnRequestAlreadyResolvedError();
  },
};

const addRequestedItems = async <Request extends OrderReturnRequest>(
  returnRequests: Request[],
  locale: Locale,
): Promise<(Request & Pick<LocalizedReturnRequest, 'items'>)[]> => {
  if (returnRequests.length === 0) return [];

  const requestedItems = await returnRepository.findItems(
    returnRequests.map((request) => request.id),
  );
  const localizedItems = await orderService.localizeItems(
    requestedItems,
    locale,
  );

  return returnRequests.map((request) => ({
    ...request,
    items: localizedItems
      .filter((item) => item.returnRequestId === request.id)
      .map(({ productName, essenceNames, base, quantity }) => ({
        productName,
        essenceNames,
        base,
        quantity,
      })),
  }));
};

const addRefundAmounts = async (
  requests: CustomerReturnRequest[],
): Promise<PendingReturnRequest[]> => {
  const returnIds = requests
    .filter(({ type }) => type === 'RETURN')
    .map(({ id }) => id);
  const refundItems =
    returnIds.length > 0
      ? await returnRepository.findRequestedRefundItems(returnIds)
      : [];
  const itemsByRequest = Map.groupBy(
    refundItems,
    ({ returnRequestId }) => returnRequestId,
  );

  return requests.map((request) => {
    const items = itemsByRequest.get(request.id);
    return {
      ...request,
      refundCents: items
        ? getRefundCents(items[0].orderTotalCents, items)
        : null,
    };
  });
};
