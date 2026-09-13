import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { hasLocale } from 'next-intl';

import { categoryService } from '@/features/categories/service';
import { createCategorySchema } from '@/features/categories/validators';
import type { Category } from '@/features/categories/schema';
import { routing } from '@/i18n/routing';
import type { ErrorResponse } from '@/lib/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLocale = searchParams.get('locale') || 'en';
    const locale = hasLocale(routing.locales, requestedLocale)
      ? requestedLocale
      : routing.defaultLocale;

    const categories = await categoryService.getAll(locale);

    return NextResponse.json<Category[]>(categories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch categories' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLocale = searchParams.get('locale') || 'en';
    const locale = hasLocale(routing.locales, requestedLocale)
      ? requestedLocale
      : routing.defaultLocale;

    const body = await request.json();
    const { success, data, error } = createCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const category = await categoryService.create(data, locale);
    revalidateTag('categories', 'max');

    return NextResponse.json<Category>(category, { status: 201 });
  } catch (error) {
    console.error('Error creating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to create category' },
      { status: 500 },
    );
  }
}
