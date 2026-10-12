import type { User } from './schema';

export type UserSummary = Pick<
  User,
  'id' | 'name' | 'email' | 'role' | 'createdAt' | 'updatedAt'
>;

export type UserWithPassword = UserSummary &
  Pick<User, 'password' | 'emailVerified'>;

export type UserVerification = Pick<User, 'id' | 'verifyTokenExpiry'>;

export interface UserFilters {
  limit?: number;
}
