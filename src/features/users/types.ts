import type { User } from './schema';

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
