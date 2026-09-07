import type { User } from '@/features/users/schema';

export type AuthUser = Pick<User, 'id' | 'name' | 'email' | 'role'>;
