import type { EmailOTPOptions } from 'better-auth/plugins';

import type { auth } from '@/auth';

import type { User } from './schema';

export type UserRole = User['role'];

export type AuthSession = typeof auth.$Infer.Session & {
  isTwoStepSetupPending: boolean;
};

export interface ExpiredSessionsRunResult {
  deletedSessions: number;
}

export type VerificationCodePurpose =
  | Parameters<EmailOTPOptions['sendVerificationOTP']>[0]['type']
  | 'current-email';
