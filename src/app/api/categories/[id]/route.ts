import { NextRequest, NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { hasLocale } from 'next-intl';

import { categoryService } from '@/features/categories/service';
import { updateCategorySchema } from '@/features/categories/validators';
import type { Category } from '@/features/categories/schema';
import { CategoryNotFoundError } from '@/features/categories/errors';
import { routing } from '@/i18n/routing';
import type { ErrorResponse } from '@/lib/types';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLocale = searchParams.get('locale') || 'en';
    const locale = hasLocale(routing.locales, requestedLocale)
      ? requestedLocale
      : routing.defaultLocale;
    const { id } = await params;

    const category = await categoryService.getById(id, locale);

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error fetching category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to fetch category' },
      { status: 500 },
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLocale = searchParams.get('locale') || 'en';
    const locale = hasLocale(routing.locales, requestedLocale)
      ? requestedLocale
      : routing.defaultLocale;
    const { id } = await params;
    const body = await request.json();
    const { success, data, error } = updateCategorySchema.safeParse(body);

    if (!success) {
      return NextResponse.json<ErrorResponse>(
        { error: 'Validation failed', details: z.flattenError(error) },
        { status: 400 },
      );
    }

    const category = await categoryService.update(id, data, locale);
    revalidateTag('categories', 'max');
    revalidateTag('category', 'max');

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error updating category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to update category' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedLocale = searchParams.get('locale') || 'en';
    const locale = hasLocale(routing.locales, requestedLocale)
      ? requestedLocale
      : routing.defaultLocale;
    const { id } = await params;

    const category = await categoryService.delete(id, locale);
    revalidateTag('categories', 'max');

    return NextResponse.json<Category>(category);
  } catch (error) {
    if (error instanceof CategoryNotFoundError) {
      return NextResponse.json<ErrorResponse>(
        { error: error.message, errorCode: error.constructor.name },
        { status: 404 },
      );
    }
    console.error('Error deleting category:', error);
    return NextResponse.json<ErrorResponse>(
      { error: 'Failed to delete category' },
      { status: 500 },
    );
  }
}
