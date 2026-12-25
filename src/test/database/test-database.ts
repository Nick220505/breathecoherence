import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const LOCAL_HOSTS = ['127.0.0.1', 'localhost'];
const TEST_DATABASE_SUFFIX = '_test';
const MIGRATIONS_FOLDER = './src/drizzle/migrations';

export function getTestDatabaseUrl(): string {
  const databaseUrl =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@127.0.0.1:5432/breathecoherence_test';
  const { hostname, pathname } = new URL(databaseUrl);

  if (
    !LOCAL_HOSTS.includes(hostname) ||
    !pathname.endsWith(TEST_DATABASE_SUFFIX)
  ) {
    throw new Error(
      `These tests erase every table, so TEST_DATABASE_URL must be a local database whose name ends in "${TEST_DATABASE_SUFFIX}"`,
    );
  }

  return databaseUrl;
}

export async function recreateTestDatabase(): Promise<void> {
  const client = postgres(getTestDatabaseUrl(), {
    max: 1,
    onnotice: () => undefined,
  });

  try {
    await client`drop schema if exists drizzle cascade`;
    await client`drop schema public cascade`;
    await client`create schema public`;
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await client.end();
  }
}
