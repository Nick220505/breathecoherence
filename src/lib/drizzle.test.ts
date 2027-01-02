import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('server-only', () => ({}));

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test('keeps few connections and closes the ones that are not used', async () => {
  const { db } = await import('./drizzle');

  expect(db.$client.options).toMatchObject({
    max: 5,
    idle_timeout: 20,
    max_lifetime: 1_800,
  });
});

test('checks the certificate of a remote database', async () => {
  vi.stubEnv(
    'DATABASE_URL',
    'postgresql://app:password@db.example.com/store?sslmode=require',
  );

  const { db } = await import('./drizzle');

  expect(db.$client.options.ssl).toBe('verify-full');
});

test('gives Better Auth the tables that it reads', async () => {
  const { db } = await import('./drizzle');

  expect(Object.keys(db.query).sort()).toEqual([
    'accounts',
    'passkeys',
    'rateLimits',
    'sessions',
    'twoFactors',
    'users',
    'verifications',
  ]);
});

test('says at once that the address of the database is missing', async () => {
  vi.stubEnv('DATABASE_URL', '');

  await expect(import('./drizzle')).rejects.toThrow(
    'Missing DATABASE_URL environment variable',
  );
});
