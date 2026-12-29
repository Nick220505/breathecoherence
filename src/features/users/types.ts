import type { User } from '@/features/auth/schema';
import type { UserRole } from '@/features/auth/types';

import type { SetUserRole } from './validators';

export type UserSummary = Pick<
  User,
  | 'id'
  | 'name'
  | 'email'
  | 'role'
  | 'banned'
  | 'banReason'
  | 'createdAt'
  | 'updatedAt'
>;

export interface UserFilters {
  limit?: number;
  offset?: number;
}

export interface UpcomingAppointmentsQuery {
  userId: string;
  currentDate: string;
  currentHour: number;
}

export interface RoleChange extends SetUserRole, UpcomingAppointmentsQuery {
  adminId: string;
}

export interface RoleChangeState {
  adminRole?: UserRole;
  currentRole: UserRole;
  newRole: UserRole;
  isOwnRole: boolean;
  hasUpcomingAppointments: boolean;
}

export type RoleChangeResult =
  | 'accepted'
  | 'admin-role-required'
  | 'own-admin-role'
  | 'upcoming-appointments';

export interface SuspensionChange extends UpcomingAppointmentsQuery {
  adminId: string;
  isSuspended: boolean;
}

export type AccountDeletionResult =
  'deleted' | 'staff-account' | 'upcoming-appointments' | 'open-orders';

export type SuspensionChangeResult =
  'accepted' | 'unchanged' | 'admin-role-required' | 'upcoming-appointments';
