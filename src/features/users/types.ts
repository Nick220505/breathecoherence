import type { User } from '@/features/auth/schema';

export type UserSummary = Pick<
  User,
  'id' | 'name' | 'email' | 'role' | 'createdAt' | 'updatedAt'
>;

export interface UserFilters {
  limit?: number;
}
