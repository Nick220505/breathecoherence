import 'server-only';

import { compare } from 'bcryptjs';
import crypto from 'crypto';

import { VerificationEmail } from '@/components/email-templates/verification-email';
import resend, { FROM_EMAIL } from '@/lib/email';
import { userService } from '@/features/users/service';
import type { UserSummary } from '@/features/users/types';

import {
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

    const verifyToken = crypto.randomInt(100000, 999999).toString();

    const user = await userService.create({
      name,
      email,
      password,
      verifyToken,
      verifyTokenExpiry: new Date(Date.now() + 30 * 60 * 1000),
    });

    await this.sendVerificationEmail(email, verifyToken);

    return user;
  },

  async verify({ email, code }: Verify): Promise<UserSummary> {
    const user = await userService.findByEmailAndVerifyToken(email, code);

    if (!user) {
      throw new InvalidVerificationError();
    }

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

    return { id: user.id, name: user.name, email: user.email, role: user.role };
  },

  async sendVerificationEmail(
    email: string,
    verificationCode: string,
  ): Promise<void> {
    const { error } = await resend.emails.send({
      from: `Breathe Coherence <${FROM_EMAIL}>`,
      to: email,
      subject: 'Verify your email address',
      react: VerificationEmail({
        verificationCode,
        companyName: 'Breathe Coherence',
      }),
    });

    if (error) {
      throw new EmailSendFailedError();
    }
  },
};
