import type { RoleChangeResult, RoleChangeState } from './types';

export function getRoleChangeResult({
  adminRole,
  currentRole,
  newRole,
  isOwnRole,
  hasUpcomingAppointments,
}: RoleChangeState): RoleChangeResult {
  if (adminRole !== 'ADMIN') return 'admin-role-required';
  if (currentRole === newRole) return 'accepted';
  if (isOwnRole) return 'own-admin-role';

  const attendsAppointments =
    currentRole === 'USER' || currentRole === 'THERAPIST';
  return attendsAppointments && hasUpcomingAppointments
    ? 'upcoming-appointments'
    : 'accepted';
}
