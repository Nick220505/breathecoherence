import 'server-only';

import { after } from 'next/server';
import { compare } from 'bcryptjs';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { verifyPassword } from 'better-auth/crypto';
import { betterAuth } from 'better-auth/minimal';
import { nextCookies } from 'better-auth/next-js';
import { admin, emailOTP, openAPI } from 'better-auth/plugins';

import {
  getVerificationEmailSubject,
  VerificationEmail,
} from '@/components/email-templates/verification-email';
import {
  AUTH_ALLOWED_HOSTS,
  COMPANY_NAME,
  MIN_PASSWORD_LENGTH,
  PRODUCTION_URL,
  SESSION_COOKIE_CACHE_SECONDS,
  VERIFICATION_CODE_ALLOWED_ATTEMPTS,
  VERIFICATION_CODE_EXPIRY_SECONDS,
  VERIFICATION_CODE_LENGTH,
} from '@/features/auth/constants';
import { accessControl, roles, userRoles } from '@/features/auth/permissions';
import { UserHasOrdersError } from '@/features/users/errors';
import { userService } from '@/features/users/service';
import { removeUserSchema } from '@/features/users/validators';
import { db } from '@/lib/drizzle';
import { sendEmail } from '@/lib/email';
import { LOCALE_HEADER, resolveLocale } from '@/lib/locale';

const isLegacyBcryptHash = (hash: string) => /^\$2[aby]\$/.test(hash);

export const auth = betterAuth({
  appName: COMPANY_NAME,
  baseURL: {
    allowedHosts: AUTH_ALLOWED_HOSTS,
    fallback: PRODUCTION_URL,
  },
  database: drizzleAdapter(db, { provider: 'pg', usePlural: true }),
  user: {
    additionalFields: {
      role: {
        type: [...userRoles],
        required: true,
        defaultValue: 'USER',
        input: false,
      },
    },
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: SESSION_COOKIE_CACHE_SECONDS,
      strategy: 'compact',
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    revokeSessionsOnPasswordReset: true,
    customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
      ...coreFields,
      role: 'USER',
      banned: false,
      banReason: null,
      banExpires: null,
      ...additionalFields,
      id,
    }),
    password: {
      verify: async ({ hash, password }) => {
        if (isLegacyBcryptHash(hash)) {
          const isLegacyPasswordValid = await compare(password, hash);
          return isLegacyPasswordValid;
        }
        const isPasswordValid = await verifyPassword({ hash, password });
        return isPasswordValid;
      },
    },
  },
  emailVerification: {
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  rateLimit: {
    storage: 'database',
  },
  advanced: {
    database: { joins: true },
    backgroundTasks: {
      handler: (promise) => after(promise),
    },
  },
  databaseHooks: {
    session: {
      create: {
        after: async ({ userId }, ctx) => {
          const locale = ctx?.headers?.get(LOCALE_HEADER);
          if (locale) {
            await userService.updateLocale(userId, resolveLocale(locale));
          }
        },
      },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/admin/remove-user') return;

      const { success, data } = removeUserSchema.safeParse(ctx.body);
      if (!success) return;

      const hasOrders = await userService.hasOrders(data.userId);
      if (!hasOrders) return;

      const { name, message } = new UserHasOrdersError();
      throw APIError.from('CONFLICT', { code: name, message });
    }),
  },
  plugins: [
    emailOTP({
      otpLength: VERIFICATION_CODE_LENGTH,
      expiresIn: VERIFICATION_CODE_EXPIRY_SECONDS,
      allowedAttempts: VERIFICATION_CODE_ALLOWED_ATTEMPTS,
      storeOTP: 'hashed',
      disableSignUp: true,
      overrideDefaultEmailVerification: true,
      changeEmail: { enabled: true },
      async sendVerificationOTP({ email, otp, type }, ctx) {
        const locale = resolveLocale(ctx?.request?.headers.get(LOCALE_HEADER));
        await sendEmail({
          to: email,
          subject: await getVerificationEmailSubject(type, locale),
          react: await VerificationEmail({
            verificationCode: otp,
            companyName: COMPANY_NAME,
            purpose: type,
            locale,
          }),
        });
      },
    }),
    admin({
      ac: accessControl,
      roles,
      defaultRole: 'USER',
      adminRoles: ['ADMIN'],
    }),
    openAPI(),
    nextCookies(),
  ],
});
