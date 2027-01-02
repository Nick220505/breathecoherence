import type { EmailOTPOptions } from 'better-auth/plugins';

import type { auth } from '@/auth';

import type { User } from './schema';

export type UserRole = User['role'];

export type AuthSession = typeof auth.$Infer.Session & {
  isTwoStepSetupPending: boolean;
};

export interface SavedPasskey {
  id: string;
  /** The password manager or the device, when it says its name. */
  name?: string;
  createdAt?: Date;
}

export interface ExpiredSessionsRunResult {
  deletedSessions: number;
}

export type SecurityChange =
  | 'password'
  | 'two-step-on'
  | 'two-step-off'
  | 'backup-codes'
  | 'passkey-added'
  | 'passkey-removed';

export type VerificationCodePurpose =
  | Parameters<EmailOTPOptions['sendVerificationOTP']>[0]['type']
  | 'current-email';
