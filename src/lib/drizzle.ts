import 'server-only';

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import {
  accounts,
  accountsRelations,
  passkeys,
  passkeysRelations,
  rateLimits,
  sessions,
  sessionsRelations,
  twoFactors,
  twoFactorsRelations,
  users,
  usersRelations,
  verifications,
} from '@/features/auth/schema';

import { getVerifiedDatabaseUrl } from './database-url';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('Missing DATABASE_URL environment variable');
}

/**
 * Signing up holds one connection for its transaction while it needs another
 * to send the code, so a limit of 1 or 2 could block two people at once.
 */
const MAX_CONNECTIONS = 5;
const IDLE_TIMEOUT_SECONDS = 20;
const MAX_LIFETIME_SECONDS = 30 * 60;

const client = postgres(getVerifiedDatabaseUrl(databaseUrl), {
  max: MAX_CONNECTIONS,
  idle_timeout: IDLE_TIMEOUT_SECONDS,
  max_lifetime: MAX_LIFETIME_SECONDS,
});

/** Better Auth is the only one that reads tables through `schema`. */
export const db = drizzle(client, {
  schema: {
    users,
    usersRelations,
    sessions,
    sessionsRelations,
    accounts,
    accountsRelations,
    verifications,
    rateLimits,
    passkeys,
    passkeysRelations,
    twoFactors,
    twoFactorsRelations,
  },
});

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
