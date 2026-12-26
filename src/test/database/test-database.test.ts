import { afterEach, describe, expect, test, vi } from 'vitest';

import { getTestDatabaseUrl, recreateTestDatabase } from './test-database';

const { connect } = vi.hoisted(() => ({ connect: vi.fn() }));

vi.mock('postgres', () => ({ default: connect }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe('the database that the tests erase', () => {
  test('is a local one unless another is given', () => {
    vi.stubEnv('TEST_DATABASE_URL', undefined);

    expect(getTestDatabaseUrl()).toBe(
      'postgresql://postgres:postgres@127.0.0.1:5432/breathecoherence_test',
    );
  });

  test.each([
    'postgresql://user:password@localhost:5433/another_test',
    'postgresql://user:password@127.0.0.1/store_test',
  ])('can be %s', (databaseUrl) => {
    vi.stubEnv('TEST_DATABASE_URL', databaseUrl);

    expect(getTestDatabaseUrl()).toBe(databaseUrl);
  });

  test.each([
    'postgresql://user:password@store.neon.tech/store_test',
    'postgresql://user:password@localhost.example.com/store_test',
    'postgresql://user:password@localhost:5432/store',
    'postgresql://user:password@localhost:5432/store_test_copy',
    'postgresql://user:password@localhost:5432/store?name=store_test',
  ])('is never %s, and nothing connects to it', async (databaseUrl) => {
    vi.stubEnv('TEST_DATABASE_URL', databaseUrl);

    expect(getTestDatabaseUrl).toThrow('TEST_DATABASE_URL must be a local');
    await expect(recreateTestDatabase()).rejects.toThrow(
      'TEST_DATABASE_URL must be a local',
    );
    expect(connect).not.toHaveBeenCalled();
  });

  test('ignores the address of the real database', () => {
    vi.stubEnv('TEST_DATABASE_URL', undefined);
    vi.stubEnv('DATABASE_URL', 'postgresql://user:password@store.neon.tech/db');

    expect(new URL(getTestDatabaseUrl()).hostname).toBe('127.0.0.1');
  });
});
