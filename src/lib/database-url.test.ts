import { expect, test } from 'vitest';

import { getVerifiedDatabaseUrl } from './database-url';

const remoteUrl = 'postgresql://app:p%40ss@db.example.com/store';
const verifiedUrl = `${remoteUrl}?sslmode=verify-full`;

test.each([
  ['nothing about encryption', remoteUrl],
  ['encryption without checking', `${remoteUrl}?sslmode=require`],
  ['no encryption', `${remoteUrl}?sslmode=disable`],
  ['a checked certificate', verifiedUrl],
])(
  'checks the certificate of a remote database that asks for %s',
  (_, databaseUrl) => {
    expect(getVerifiedDatabaseUrl(databaseUrl)).toBe(verifiedUrl);
  },
);

test('keeps the other options of the address', () => {
  expect(
    getVerifiedDatabaseUrl(
      `${remoteUrl}?sslmode=require&channel_binding=require`,
    ),
  ).toBe(`${verifiedUrl}&channel_binding=require`);
});

test.each(['127.0.0.1:5432', 'localhost:5432', '[::1]:5432'])(
  'leaves a database in %s as it is',
  (host) => {
    const databaseUrl = `postgresql://postgres:postgres@${host}/store_test`;

    expect(getVerifiedDatabaseUrl(databaseUrl)).toBe(databaseUrl);
  },
);
