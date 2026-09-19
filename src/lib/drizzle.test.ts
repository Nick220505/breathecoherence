import { drizzle } from 'drizzle-orm/pglite';

let db: ReturnType<typeof drizzle>;

export function setTestDb(testDbInstance: ReturnType<typeof drizzle>) {
  db = testDbInstance;
}

export { db };
