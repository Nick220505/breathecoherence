import {
  PASSWORD_CONFIRMATION_MINUTES,
  STAFF_SESSION_HOURS,
} from './constants';

const MINUTE_IN_MILLISECONDS = 60 * 1_000;
const HOUR_IN_MILLISECONDS = 60 * MINUTE_IN_MILLISECONDS;

/** `createdAt` is the last time that the person proved who they are. */
interface StaffSession {
  role?: string | null;
  createdAt: Date;
}

export function isStaffSessionOver({ role, createdAt }: StaffSession): boolean {
  if (!role || role === 'USER') return false;
  const age = Date.now() - createdAt.getTime();
  return age >= STAFF_SESSION_HOURS * HOUR_IN_MILLISECONDS;
}

export function isPasswordConfirmationPending({
  createdAt,
}: Pick<StaffSession, 'createdAt'>): boolean {
  const age = Date.now() - createdAt.getTime();
  return age >= PASSWORD_CONFIRMATION_MINUTES * MINUTE_IN_MILLISECONDS;
}
