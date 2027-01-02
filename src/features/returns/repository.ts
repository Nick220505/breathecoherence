import 'server-only';

import {
  and,
  desc,
  eq,
  exists,
  inArray,
  isNotNull,
  notExists,
  or,
  sql,
  sum,
} from 'drizzle-orm';
import { alias, type AnyPgColumn } from 'drizzle-orm/pg-core';

import { users } from '@/features/auth/schema';
import { orderItems, orders } from '@/features/orders/schema';
import { returnToStock } from '@/features/products/stock-queries';
import { createRefund } from '@/features/refunds/refund-queries';
import { db, type Transaction } from '@/lib/drizzle';

import { getRefundCents } from './refund-amount';
import { isApprovedReturn } from './return-queries';
import { returnRequestItems, returnRequests } from './schema';
import type {
  CreateReturnRequestInput,
  CreateReturnRequestResult,
  OrderReturnRequest,
  RequestedRefundItem,
  ReturnRequestItem,
  ReturnRequestWithCustomer,
  ReviewedReturnRequest,
} from './types';

const sumUnits = (quantity: AnyPgColumn) =>
  sql`coalesce(${sum(quantity)}, 0)`.mapWith(Number).as('units');

const ownItems = alias(returnRequestItems, 'own_items');

const selectOwnItems = () =>
  db
    .select({ id: ownItems.id })
    .from(ownItems)
    .where(eq(ownItems.returnRequestId, returnRequests.id));

const pastReturnItems = alias(returnRequestItems, 'past_return_items');
const pastReturns = alias(returnRequests, 'past_returns');

const selectPastReturnedUnits = () =>
  db
    .select({ units: sumUnits(pastReturnItems.quantity) })
    .from(pastReturnItems)
    .innerJoin(pastReturns, eq(pastReturnItems.returnRequestId, pastReturns.id))
    .where(
      and(
        eq(pastReturnItems.orderItemId, orderItems.id),
        eq(pastReturns.type, 'RETURN'),
        eq(pastReturns.status, 'APPROVED'),
      ),
    );

const returnRequestOrderId = sql<string>`coalesce(${returnRequests.latestForOrderId}, ${returnRequests.supersededForOrderId})`;

const returnRequestColumns = {
  id: returnRequests.id,
  orderId: returnRequestOrderId,
  requesterId: returnRequests.requesterId,
  type: returnRequests.type,
  reason: returnRequests.reason,
  status: returnRequests.status,
  reviewedById: returnRequests.reviewedById,
  reviewedAt: returnRequests.reviewedAt,
  createdAt: returnRequests.createdAt,
  updatedAt: returnRequests.updatedAt,
};

const returnRequestWithCustomerColumns = {
  ...returnRequestColumns,
  customerName: users.name,
  customerEmail: users.email,
};

const isRequestForOrder = (orderId: string) =>
  or(
    eq(returnRequests.latestForOrderId, orderId),
    eq(returnRequests.supersededForOrderId, orderId),
  );

const selectReturnedUnits = async (
  client: typeof db | Transaction,
  orderId: string,
): Promise<Map<string, number>> => {
  const returnedItems = await client
    .select({
      orderItemId: returnRequestItems.orderItemId,
      units: sum(returnRequestItems.quantity).mapWith(Number),
    })
    .from(returnRequestItems)
    .innerJoin(
      returnRequests,
      eq(returnRequestItems.returnRequestId, returnRequests.id),
    )
    .where(and(isRequestForOrder(orderId), isApprovedReturn))
    .groupBy(returnRequestItems.orderItemId);

  return new Map(
    returnedItems.map(({ orderItemId, units }) => [orderItemId, units]),
  );
};

export const returnRepository = {
  findByRequester(requesterId: string): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select(returnRequestWithCustomerColumns)
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.requesterId, requesterId))
      .orderBy(desc(returnRequests.createdAt));
  },

  findPending(): Promise<ReturnRequestWithCustomer[]> {
    return db
      .select(returnRequestWithCustomerColumns)
      .from(returnRequests)
      .innerJoin(users, eq(returnRequests.requesterId, users.id))
      .where(eq(returnRequests.status, 'REQUESTED'))
      .orderBy(desc(returnRequests.createdAt));
  },

  findByOrder({
    orderId,
    requesterId,
  }: {
    orderId: string;
    requesterId: string;
  }): Promise<OrderReturnRequest[]> {
    return db
      .select(returnRequestColumns)
      .from(returnRequests)
      .where(
        and(
          isRequestForOrder(orderId),
          eq(returnRequests.requesterId, requesterId),
        ),
      )
      .orderBy(desc(returnRequests.createdAt));
  },

  findItems(requestIds: string[]): Promise<ReturnRequestItem[]> {
    return db
      .select({
        returnRequestId: returnRequests.id,
        productId: orderItems.productId,
        productName: orderItems.productName,
        customBlendEssenceIds: orderItems.customBlendEssenceIds,
        base: orderItems.base,
        quantity:
          sql<number>`coalesce(${returnRequestItems.quantity}, ${orderItems.quantity})`.mapWith(
            Number,
          ),
      })
      .from(returnRequests)
      .innerJoin(orderItems, eq(orderItems.orderId, returnRequestOrderId))
      .leftJoin(
        returnRequestItems,
        and(
          eq(returnRequestItems.returnRequestId, returnRequests.id),
          eq(returnRequestItems.orderItemId, orderItems.id),
        ),
      )
      .where(
        and(
          inArray(returnRequests.id, requestIds),
          or(isNotNull(returnRequestItems.id), notExists(selectOwnItems())),
        ),
      )
      .orderBy(orderItems.createdAt, orderItems.id);
  },

  findRequestedRefundItems(
    requestIds: string[],
  ): Promise<RequestedRefundItem[]> {
    return db
      .select({
        returnRequestId: returnRequests.id,
        orderTotalCents: orders.totalCents,
        priceCents: orderItems.priceCents,
        quantity: orderItems.quantity,
        returnedUnits: selectPastReturnedUnits().as('returned_units'),
        requestedUnits:
          sql`case when ${exists(selectOwnItems())} then coalesce(${returnRequestItems.quantity}, 0) else ${orderItems.quantity} end`.mapWith(
            Number,
          ),
      })
      .from(returnRequests)
      .innerJoin(orders, eq(orders.id, returnRequestOrderId))
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .leftJoin(
        returnRequestItems,
        and(
          eq(returnRequestItems.returnRequestId, returnRequests.id),
          eq(returnRequestItems.orderItemId, orderItems.id),
        ),
      )
      .where(inArray(returnRequests.id, requestIds));
  },

  findReturnedUnits(orderId: string): Promise<Map<string, number>> {
    return selectReturnedUnits(db, orderId);
  },

  async findById(id: string): Promise<OrderReturnRequest | undefined> {
    const [request] = await db
      .select(returnRequestColumns)
      .from(returnRequests)
      .where(eq(returnRequests.id, id));
    return request;
  },

  create({
    items: requestedItems,
    orderId,
    ...request
  }: CreateReturnRequestInput): Promise<CreateReturnRequestResult> {
    return db.transaction(async (tx): Promise<CreateReturnRequestResult> => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(
          and(eq(orders.id, orderId), eq(orders.userId, request.requesterId)),
        )
        .for('update');

      if (!order || !['PAID', 'SHIPPED'].includes(order.status))
        return { outcome: 'not-allowed' };

      const [openRequest] = await tx
        .select()
        .from(returnRequests)
        .where(
          and(
            eq(returnRequests.latestForOrderId, orderId),
            eq(returnRequests.status, 'REQUESTED'),
          ),
        );
      if (openRequest) return { outcome: 'already-requested' };

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));
      const returnedUnits = await selectReturnedUnits(tx, orderId);
      const hasEnoughUnits = requestedItems.every(
        ({ orderItemId, quantity }) => {
          const item = items.find(({ id }) => id === orderItemId);
          return (
            item !== undefined &&
            quantity <= item.quantity - (returnedUnits.get(orderItemId) ?? 0)
          );
        },
      );
      if (!hasEnoughUnits) return { outcome: 'quantity-exceeded' };

      await tx
        .update(returnRequests)
        .set({ latestForOrderId: null, supersededForOrderId: orderId })
        .where(eq(returnRequests.latestForOrderId, orderId));

      const [returnRequest] = await tx
        .insert(returnRequests)
        .values({ ...request, latestForOrderId: orderId })
        .returning(returnRequestColumns);
      await tx.insert(returnRequestItems).values(
        requestedItems.map((item) => ({
          ...item,
          returnRequestId: returnRequest.id,
        })),
      );

      return { outcome: 'created', returnRequest };
    });
  },

  resolve({
    id,
    reviewerId,
    status,
  }: {
    id: string;
    reviewerId: string;
    status: 'APPROVED' | 'REJECTED';
  }): Promise<ReviewedReturnRequest | undefined> {
    return db.transaction(async (tx) => {
      const [request] = await tx
        .select()
        .from(returnRequests)
        .where(eq(returnRequests.id, id))
        .for('update');

      if (!request?.latestForOrderId || request.status !== 'REQUESTED')
        return undefined;

      const orderId = request.latestForOrderId;
      let refundId: string | null = null;

      if (status === 'APPROVED') {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, orderId))
          .for('update');

        if (!order || !['PAID', 'SHIPPED'].includes(order.status)) {
          return undefined;
        }

        if (request.type === 'RETURN') {
          const requestedItems = await tx
            .select()
            .from(returnRequestItems)
            .where(eq(returnRequestItems.returnRequestId, id));
          const items = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderId));
          const returnedUnits = await selectReturnedUnits(tx, orderId);

          const itemsToRestock = items.map((item) => {
            const requestedItem = requestedItems.find(
              ({ orderItemId }) => orderItemId === item.id,
            );
            const requestedQuantity =
              requestedItems.length === 0
                ? item.quantity
                : (requestedItem?.quantity ?? 0);
            const remainingQuantity =
              item.quantity - (returnedUnits.get(item.id) ?? 0);
            return {
              ...item,
              remainingQuantity,
              quantity: Math.min(requestedQuantity, remainingQuantity),
            };
          });
          refundId = await createRefund(tx, {
            orderId,
            returnRequestId: id,
            amountCents: getRefundCents(
              order.totalCents,
              items.map((item, index) => ({
                priceCents: item.priceCents,
                quantity: item.quantity,
                returnedUnits: returnedUnits.get(item.id) ?? 0,
                requestedUnits: itemsToRestock[index].quantity,
              })),
            ),
          });
          await returnToStock(
            tx,
            itemsToRestock.filter(({ quantity }) => quantity > 0),
          );

          const isFullyReturned = itemsToRestock.every(
            ({ quantity, remainingQuantity }) => quantity === remainingQuantity,
          );
          if (isFullyReturned) {
            await tx
              .update(orders)
              .set({ status: 'RETURNED' })
              .where(eq(orders.id, orderId));
          }
        }
      }

      const [updatedRequest] = await tx
        .update(returnRequests)
        .set({
          status,
          reviewedById: reviewerId,
          reviewedAt: new Date(),
        })
        .where(eq(returnRequests.id, id))
        .returning(returnRequestColumns);

      return { ...updatedRequest, refundId };
    });
  },
};
