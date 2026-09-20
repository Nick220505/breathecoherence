import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getLocale } from 'next-intl/server';

import { auth } from '@/auth';
import { productService } from '@/features/products/service';
import { createProductSchema } from '@/features/products/validators';
import type { Product } from '@/features/products/schema';
import type { ErrorResponse } from '@/lib/types';

export async function GET() {
  try {
    const locale = await getLocale();
    const products = await productService.getAll(locale);

    return NextResponse.json<Product[]>(products);
  } catch (error) {
    console.error('Error fetching products:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch products' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Authentication required' },
        { status: 401 },
      );
    }

    if (session.user.role !== 'ADMIN') {
      return NextResponse.json<ErrorResponse>(
        { error: 'Insufficient permissions' },
        { status: 403 },
      );
    }

    const body = await request.json();
    const { success, data, error } = createProductSchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const locale = await getLocale();
    const product = await productService.create(data, locale);
    revalidateTag('products', 'max');

    return NextResponse.json<Product>(product, { status: 201 });
  } catch (error) {
    console.error('Error creating product:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create product' },
      { status: 500 },
    );
  }
}
