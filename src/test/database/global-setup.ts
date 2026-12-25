import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import type { TestProject } from 'vitest/node';

const MIGRATIONS_FOLDER = './src/drizzle/migrations';

export async function setup({ config }: TestProject) {
  const databaseUrl = config.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('Missing the URL of the test database');

  const client = postgres(databaseUrl, { max: 1, onnotice: () => undefined });

  try {
    await client`drop schema if exists drizzle cascade`;
    await client`drop schema public cascade`;
    await client`create schema public`;
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await client.end();
  }
}
