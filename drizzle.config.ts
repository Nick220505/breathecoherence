import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

import { getVerifiedDatabaseUrl } from './src/lib/database-url';

config({ path: '.env.local' });

/** Migrations change the tables, which the role of the app must not be able to do. */
const databaseUrl =
  process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;

export default defineConfig({
  schema: './src/features/**/schema.ts',
  out: './src/drizzle/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: databaseUrl ? getVerifiedDatabaseUrl(databaseUrl) : '',
  },
});
