import {
  boolean,
  pgEnum,
  pgTable,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ['USER', 'EMPLOYEE', 'ADMIN']);
export type UserRole = (typeof roleEnum.enumValues)[number];

export const users = pgTable('users', {
  id: varchar('id', { length: 255 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: varchar('name', { length: 255 }).notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  password: varchar('password', { length: 255 }).notNull(),
  role: roleEnum('role').notNull().default('USER'),
  emailVerified: boolean('email_verified').notNull().default(false),
  verifyToken: varchar('verify_token', { length: 255 }).unique(),
  verifyTokenExpiry: timestamp('verify_token_expiry'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type UserInsert = typeof users.$inferInsert;
