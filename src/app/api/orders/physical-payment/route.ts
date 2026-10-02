import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { auth } from '@/auth';
import { OrderEmailSendFailedError } from '@/features/orders/errors';
import { orderService } from '@/features/orders/service';
import type { CheckoutConfirmation } from '@/features/orders/types';
import {
  calculateCheckoutTotals,
  physicalOrderRequestSchema,
} from '@/features/orders/validators';
import {
  InsufficientStockError,
  ProductNotFoundError,
} from '@/features/products/errors';
import { productService } from '@/features/products/service';
import type { ErrorResponse } from '@/lib/types';

/**
 * Create an order for payment at a physical location
 * @description Create a pending order without using an online payment provider
 * @body PhysicalOrderRequest
 * @response CheckoutConfirmation
 * @responseDescription Pending order confirmation
 * @openapi
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    const { success, data, error } = physicalOrderRequestSchema.safeParse(
      await request.json(),
    );

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const validatedItems = await productService.validateCartItems(data.items);
    const subtotal = validatedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
    const { total } = calculateCheckoutTotals(subtotal);
    const order = await orderService.createOrder(
      session.user.id,
      total,
      validatedItems.map((item) => ({
        productId: item.productId,
        productName: item.name,
        productDescription: item.description,
        productImageBase64: item.imageBase64,
        customBlendEssenceIds: item.customBlendEssenceIds,
        quantity: item.quantity,
        price: item.price,
      })),
    );

    try {
      await orderService.sendOrderConfirmationEmail({
        orderId: order.id,
        customerName: data.shippingDetails.name,
        customerEmail: data.shippingDetails.email,
        items: validatedItems.map((item) => ({
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        })),
        total,
        shippingAddress: {
          address: data.shippingDetails.address,
          city: data.shippingDetails.city,
          state: data.shippingDetails.state,
          zipCode: data.shippingDetails.postalCode,
        },
      });
    } catch (error) {
      if (error instanceof OrderEmailSendFailedError) {
        console.error('Physical payment order email failed:', error);
      } else {
        throw error;
      }
    }

    const confirmation: CheckoutConfirmation = {
      orderId: order.id,
      status: order.status,
      amount: total,
    };

    return NextResponse.json<CheckoutConfirmation>(confirmation, {
      status: 201,
    });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    if (error instanceof InsufficientStockError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 409 },
      );
    }
    console.error('Error creating physical payment order:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create order' },
      { status: 500 },
    );
  }
}
