import { createSafeActionClient } from 'next-safe-action';
import { getLocale } from 'next-intl/server';

import { auth } from '@/auth';
import type { Locale } from '@/i18n/routing';
import {
  DatabaseError,
  ForeignKeyConstraintViolationError,
  InternalServerError,
  RecordNotFoundError,
  UniqueConstraintViolationError,
  UnauthorizedError,
} from './errors';

export const actionClient = createSafeActionClient({
  handleServerError(error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    if (errorMessage.includes('unique constraint')) {
      return new UniqueConstraintViolationError().message;
    }
    if (errorMessage.includes('foreign key constraint')) {
      return new ForeignKeyConstraintViolationError().message;
    }
    if (
      errorMessage.includes('not found') ||
      errorMessage.includes('No rows returned')
    ) {
      return new RecordNotFoundError().message;
    }

    if (errorMessage.includes('database') || errorMessage.includes('sql')) {
      return new DatabaseError().message;
    }

    return new InternalServerError().message;
  },
});

export const actionClientWithLocale = actionClient.use(async ({ next }) => {
  const locale = (await getLocale()) as Locale;

  return next({
    ctx: {
      locale,
    },
  });
});

export const actionClientWithAuth = actionClient.use(async ({ next }) => {
  const session = await auth();

  if (!session?.user) {
    throw new UnauthorizedError();
  }

  return next({
    ctx: {
      user: session.user,
    },
  });
});
