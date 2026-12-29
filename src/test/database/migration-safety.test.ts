import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { findBreakingChanges, isCheckedMigration } from './migration-safety';

const migrationsFolder = path.resolve(
  import.meta.dirname,
  '../../drizzle/migrations',
);
const migrations = readdirSync(migrationsFolder)
  .filter((file) => file.endsWith('.sql'))
  .map((file): [string, string] => [
    file,
    readFileSync(path.join(migrationsFolder, file), 'utf8'),
  ]);

test('no new migration breaks the version of the site that is still running', () => {
  const breakingChanges = migrations
    .filter(([file]) => isCheckedMigration(file))
    .flatMap(([file, migration]) =>
      findBreakingChanges(migration).map((change) => `${file} ${change}`),
    );

  expect(
    breakingChanges,
    'Vercel changes the database before it builds the site. Read "Migrations" in AGENTS.md.',
  ).toEqual([]);
});

test('finds the changes of the old migrations that would not be allowed now', () => {
  const files = migrations
    .filter(([, migration]) => findBreakingChanges(migration).length > 0)
    .map(([file]) => file.slice(0, 4));

  expect(files).toEqual(
    expect.arrayContaining(['0004', '0006', '0007', '0008', '0009']),
  );
});

describe('findBreakingChanges', () => {
  test.each([
    ['removes something', 'ALTER TABLE "orders" DROP COLUMN "notes";'],
    ['removes something', 'DROP TABLE "orders";'],
    ['removes something', 'DROP TYPE "public"."role";'],
    [
      'removes something',
      'ALTER TABLE "users" ALTER COLUMN "role" DROP DEFAULT;',
    ],
    ['renames something', 'ALTER TABLE "orders" RENAME TO "sales";'],
    [
      'renames something',
      'ALTER TABLE "orders" RENAME COLUMN "notes" TO "comments";',
    ],
    [
      'requires a value',
      'ALTER TABLE "orders" ALTER COLUMN "notes" SET NOT NULL;',
    ],
    [
      'adds a required column without a default',
      'ALTER TABLE "orders" ADD COLUMN "size" text NOT NULL;',
    ],
    [
      'changes the type of a column',
      'ALTER TABLE "users" ALTER COLUMN "id" SET DATA TYPE text;',
    ],
    [
      'rejects values that were valid',
      'ALTER TABLE "orders" ADD CONSTRAINT "a" CHECK ("orders"."a" > 0);',
    ],
    [
      'rejects values that were valid',
      'CREATE UNIQUE INDEX "a" ON "orders" USING btree ("notes");',
    ],
    ['deletes data', 'DELETE FROM "orders";'],
    ['deletes data', 'TRUNCATE "orders";'],
  ])('says that a statement %s', (change, statement) => {
    expect(findBreakingChanges(statement)).toEqual([`${change}: ${statement}`]);
  });

  test.each([
    'ALTER TABLE "orders" ADD COLUMN "notes" text;',
    `ALTER TABLE "orders" ADD COLUMN "type" text DEFAULT 'a' NOT NULL;`,
    'ALTER TABLE "orders" ALTER COLUMN "notes" DROP NOT NULL;',
    'CREATE INDEX "a" ON "orders" USING btree ("notes");',
    'DROP INDEX "a";',
    'ALTER TABLE "orders" ADD CONSTRAINT "a" FOREIGN KEY ("a") REFERENCES "public"."users"("id");',
    `ALTER TYPE "public"."order_status" ADD VALUE 'LOST';`,
    '-- it does not drop column "notes"\nSELECT 1;',
  ])('accepts %s', (statement) => {
    expect(findBreakingChanges(statement)).toEqual([]);
  });

  test('accepts the limits of a table that is new', () => {
    const migration = [
      'CREATE TABLE "gifts" ("id" text PRIMARY KEY NOT NULL);',
      'CREATE UNIQUE INDEX "a" ON "gifts" USING btree ("id");',
      'ALTER TABLE "gifts" ADD CONSTRAINT "b" UNIQUE("id");',
    ].join('--> statement-breakpoint\n');

    expect(findBreakingChanges(migration)).toEqual([]);
  });

  test('accepts only the statement that says why it is safe', () => {
    const migration = [
      '-- safe: nothing reads it since the release of January 1\nALTER TABLE "orders" DROP COLUMN "a";',
      'ALTER TABLE "orders" DROP COLUMN "b";',
    ].join('--> statement-breakpoint\n');

    expect(findBreakingChanges(migration)).toEqual([
      'removes something: ALTER TABLE "orders" DROP COLUMN "b";',
    ]);
  });
});
