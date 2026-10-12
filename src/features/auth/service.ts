import 'server-only';

import { compare } from 'bcryptjs';
import crypto from 'crypto';

import { VerificationEmail } from '@/components/email-templates/verification-email';
import { sendEmail } from '@/lib/email';
import { userService } from '@/features/users/service';
import type { UserSummary } from '@/features/users/types';

import {
  COMPANY_NAME,
  VERIFY_TOKEN_EXPIRY_MS,
  VERIFY_TOKEN_MAX,
  VERIFY_TOKEN_MIN,
} from './constants';
import {
  EmailNotVerifiedError,
  EmailSendFailedError,
  InvalidCredentialsError,
  InvalidVerificationError,
  UserExistsError,
} from './errors';
import type { Login, Register, Verify } from './validators';
import type { AuthUser } from './types';

export const authService = {
  async register({ name, email, password }: Register): Promise<AuthUser> {
    const existingUser = await userService.findByEmail(email);

    if (existingUser) {
      throw new UserExistsError();
    }

    const verifyToken = crypto
      .randomInt(VERIFY_TOKEN_MIN, VERIFY_TOKEN_MAX)
      .toString();

    const user = await userService.create({
      name,
      email,
      password,
      verifyToken,
      verifyTokenExpiry: new Date(Date.now() + VERIFY_TOKEN_EXPIRY_MS),
    });

    await this.sendVerificationEmail(email, verifyToken);

    return user;
  },

  async verify({ email, code }: Verify): Promise<UserSummary> {
    const user = await userService.findByEmailAndVerifyToken(email, code);
    const isCodeExpired =
      !user?.verifyTokenExpiry || user.verifyTokenExpiry < new Date();

    if (!user || isCodeExpired) throw new InvalidVerificationError();

    return userService.update(user.id, {
      emailVerified: true,
      verifyToken: null,
      verifyTokenExpiry: null,
    });
  },

  async login({ email, password }: Login): Promise<AuthUser> {
    const user = await userService.findByEmailWithPassword(email);

    if (!user || !(await compare(password, user.password))) {
      throw new InvalidCredentialsError();
    }

    if (!user.emailVerified) throw new EmailNotVerifiedError();

    return { id: user.id, name: user.name, email: user.email, role: user.role };
  },

  async sendVerificationEmail(
    email: string,
    verificationCode: string,
  ): Promise<void> {
    try {
      await sendEmail({
        to: email,
        subject: 'Verify your email address',
        react: VerificationEmail({
          verificationCode,
          companyName: COMPANY_NAME,
        }),
      });
    } catch {
      throw new EmailSendFailedError();
    }
  },
};
