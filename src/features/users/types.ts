import type { User } from './schema';

export type UserSummary = Pick<
  User,
  'id' | 'name' | 'email' | 'role' | 'createdAt' | 'updatedAt'
>;

export type UserWithPassword = Pick<
  User,
  | 'id'
  | 'name'
  | 'email'
  | 'role'
  | 'emailVerified'
  | 'verifyToken'
  | 'verifyTokenExpiry'
  | 'createdAt'
  | 'updatedAt'
> & { password: string };
