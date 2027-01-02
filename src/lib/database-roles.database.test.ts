import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, beforeAll, expect, test } from 'vitest';

import { getTestDatabaseUrl } from '@/test/database/test-database';

const role = `app_${randomUUID().replaceAll('-', '')}`;
const password = randomUUID();
const script = readFileSync('docs/database-roles.sql', 'utf8')
  .replaceAll('breathecoherence_app', role)
  .replace('replace_with_a_long_random_password', password);

const owner = postgres(getTestDatabaseUrl(), {
  max: 1,
  onnotice: () => undefined,
});
const app = postgres(getTestDatabaseUrl(), {
  max: 1,
  username: role,
  password,
});

const PERMISSION_DENIED = { code: '42501' };

beforeAll(async () => {
  await owner.unsafe(script);
  await owner.unsafe(script);
});

afterAll(async () => {
  await app.end();
  await owner`drop table if exists later_table`;
  await owner.unsafe(`drop owned by ${role}; drop role ${role}`);
  await owner.end();
});

test('the role of the app reads and writes the rows', async () => {
  const name = `Category ${role}`;

  await app`insert into categories (id, name, description) values (${role}, ${name}, 'Test')`;
  await app`update categories set name = ${`${name} 2`} where id = ${role}`;
  const [deleted] =
    await app`delete from categories where id = ${role} returning name`;

  expect(deleted).toEqual({ name: `${name} 2` });
});

test('the role of the app does not wait forever', async () => {
  const [limits] = await app`
    select
      current_setting('statement_timeout') as statement,
      current_setting('lock_timeout') as lock,
      current_setting('idle_in_transaction_session_timeout') as idle`;

  expect(limits).toEqual({ statement: '30s', lock: '10s', idle: '1min' });
});

test.each([
  'create table intruders (id text)',
  'alter table users add column intruder text',
  'drop table users',
  'truncate users',
  'create role intruder',
])('the role of the app cannot run "%s"', async (statement) => {
  await expect(app.unsafe(statement)).rejects.toMatchObject(PERMISSION_DENIED);
});

test('the activity log only grows, even when the person is deleted', async () => {
  await app`insert into users (id, name, email) values (${role}, 'Sara', ${`${role}@example.com`})`;
  await app`
    insert into activity_logs (id, action, staff_id, staff_name, entity_id)
    values (${role}, 'PRODUCT_DELETED', ${role}, 'Sara', 'product')`;

  await expect(
    app`update activity_logs set staff_name = 'Nobody'`,
  ).rejects.toMatchObject(PERMISSION_DENIED);
  await expect(app`delete from activity_logs`).rejects.toMatchObject(
    PERMISSION_DENIED,
  );

  await app`delete from users where id = ${role}`;
  const [entry] =
    await app`select staff_id, staff_name from activity_logs where id = ${role}`;
  expect(entry).toEqual({ staff_id: null, staff_name: 'Sara' });

  await owner`delete from activity_logs where id = ${role}`;
});

test('the role of the app can use the tables of later migrations', async () => {
  await owner`create table later_table (id text)`;

  await app`insert into later_table values ('new')`;

  const [row] = await app`select id from later_table`;
  expect(row).toEqual({ id: 'new' });
});
