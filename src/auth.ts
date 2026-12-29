import 'server-only';

import { createHmac } from 'node:crypto';

import { after } from 'next/server';
import type { GenericEndpointContext } from '@better-auth/core';
import {
  defineRequestState,
  getCurrentAuthEndpointContext,
} from '@better-auth/core/context';
import { BASE_ERROR_CODES } from '@better-auth/core/error';
import { passkey } from '@better-auth/passkey';
import { compare } from 'bcryptjs';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
  isAPIError,
} from 'better-auth/api';
import { deleteSessionCookie } from 'better-auth/cookies';
import { verifyPassword } from 'better-auth/crypto';
import { betterAuth } from 'better-auth/minimal';
import { nextCookies } from 'better-auth/next-js';
import { admin, emailOTP, openAPI, twoFactor } from 'better-auth/plugins';
import type { Locale } from 'next-intl';
import { z } from 'zod';

import {
  AccountExistsEmail,
  getAccountExistsEmailSubject,
} from '@/components/email-templates/account-exists-email';
import {
  EmailChangedEmail,
  getEmailChangedEmailSubject,
} from '@/components/email-templates/email-changed-email';
import {
  getInvitationEmailSubject,
  InvitationEmail,
} from '@/components/email-templates/invitation-email';
import {
  getSecurityNoticeEmailSubject,
  SecurityNoticeEmail,
} from '@/components/email-templates/security-notice-email';
import {
  getVerificationEmailSubject,
  VerificationEmail,
} from '@/components/email-templates/verification-email';
import { activityService } from '@/features/activity/service';
import {
  AUTH_ALLOWED_HOSTS,
  CODE_EMAIL_PATHS,
  KNOWN_BROWSER_COOKIE,
  KNOWN_BROWSER_EXPIRY_SECONDS,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  PASSKEY_CHANGE_PATHS,
  PASSKEY_DOMAINS,
  PENDING_REGISTRATION_COOKIE,
  PENDING_REGISTRATION_EXPIRY_SECONDS,
  UNUSED_AUTH_PATHS,
  VERIFICATION_CODE_ALLOWED_ATTEMPTS,
  VERIFICATION_CODE_EXPIRY_SECONDS,
  VERIFICATION_CODE_LENGTH,
} from '@/features/auth/constants';
import {
  EmailNotSentError,
  PasswordConfirmationRequiredError,
  TwoStepSetupRequiredError,
} from '@/features/auth/errors';
import { isLeakedPassword } from '@/features/auth/leaked-passwords';
import {
  accessControl,
  isTwoStepSetupPending,
  roles,
  userRoles,
} from '@/features/auth/permissions';
import {
  isPasswordConfirmationPending,
  isStaffSessionOver,
} from '@/features/auth/session-rules';
import type { SecurityChange } from '@/features/auth/types';
import {
  changeEmailSchema,
  createdUserSchema,
  forgotPasswordSchema,
  loginSchema,
  newPasswordSchema,
  signUpAnswerSchema,
  signUpSchema,
} from '@/features/auth/validators';
import { BOT_CHECKED_AUTH_PATHS } from '@/features/bot-check/constants';
import { BotDetectedError } from '@/features/bot-check/errors';
import { botCheckService } from '@/features/bot-check/service';
import { TooManyRequestsError } from '@/features/request-limits/errors';
import { requestLimitService } from '@/features/request-limits/service';
import type { LimitedAction } from '@/features/request-limits/types';
import {
  AdminRoleRequiredError,
  OwnAdminRoleError,
  UserHasAppointmentHistoryError,
  UserHasOrdersError,
  UserHasReviewedReturnsError,
  UserHasUpcomingAppointmentsError,
} from '@/features/users/errors';
import { userService } from '@/features/users/service';
import {
  adminUserUpdateSchema,
  createUserSchema,
  newUserFieldsSchema,
  localeSchema,
  removeUserSchema,
  setUserRoleSchema,
  suspendUserSchema,
  updatedUserSchema,
  updateProfileSchema,
} from '@/features/users/validators';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { db } from '@/lib/drizzle';
import { sendEmail } from '@/lib/email';
import { reportError } from '@/lib/error-alerts';
import { LOCALE_HEADER, resolveLocale } from '@/lib/locale';
import { COMPANY_NAME, PRODUCTION_URL } from '@/lib/site';

const isLegacyBcryptHash = (hash: string) => /^\$2[aby]\$/.test(hash);

const { VERCEL_ENV } = process.env;
const environment =
  VERCEL_ENV === 'production' || VERCEL_ENV === 'preview'
    ? VERCEL_ENV
    : 'development';

const NEW_PASSWORD_PATHS = [
  '/sign-up/email',
  '/change-password',
  '/email-otp/reset-password',
];
const SECURITY_CHANGES: Partial<Record<string, SecurityChange>> = {
  '/change-password': 'password',
  '/email-otp/reset-password': 'password',
  '/two-factor/disable': 'two-step-off',
  '/two-factor/generate-backup-codes': 'backup-codes',
  '/passkey/verify-registration': 'passkey-added',
  '/passkey/delete-passkey': 'passkey-removed',
};
const API_REFERENCE_PATHS = ['/reference', '/open-api/generate-schema'];

const unsentEmailError = defineRequestState<
  EmailNotSentError | TooManyRequestsError | null
>(() => null);
const signInEmailHash = defineRequestState<string | null>(() => null);
const previousEmail = defineRequestState<string | null>(() => null);
const isTwoStepTurnedOn = defineRequestState<boolean>(() => false);

const sendRequiredEmail = async (email: Parameters<typeof sendEmail>[0]) => {
  try {
    await sendEmail(email);
  } catch (error) {
    await unsentEmailError.set(new EmailNotSentError());
    throw error;
  }
};

/** A sign-in sends a code only when the email was never confirmed. */
const limitSignInCodes = async () => {
  const emailHash = await signInEmailHash.get();
  if (!emailHash) return;

  try {
    await requestLimitService.enforce('code-email', emailHash);
  } catch (error) {
    if (error instanceof TooManyRequestsError)
      await unsentEmailError.set(error);
    throw error;
  }
};

const getPageUrl = (
  href: '/login' | '/forgot-password',
  locale: Locale,
  { baseURL }: Pick<GenericEndpointContext['context'], 'baseURL'>,
) => new URL(getPathname({ href, locale }), baseURL).toString();

const parseBody = <Schema extends z.ZodType>(
  schema: Schema,
  body: unknown,
): z.infer<Schema> => {
  const { success, data } = schema.safeParse(body);
  if (!success) {
    throw APIError.from('BAD_REQUEST', BASE_ERROR_CODES.VALIDATION_ERROR);
  }
  return data;
};

/** Keeps the emails of people out of the table of counters. */
const hashEmail = (
  email: string,
  { secret }: Pick<GenericEndpointContext['context'], 'secret'>,
) => createHmac('sha256', secret).update(email.toLowerCase()).digest('hex');

const rejectBots = async () => {
  try {
    await botCheckService.rejectBots();
  } catch (error) {
    if (!(error instanceof BotDetectedError)) throw error;
    const { name, message } = error;
    throw APIError.from('FORBIDDEN', { code: name, message });
  }
};

const limitRequests = async (action: LimitedAction, requester: string) => {
  try {
    await requestLimitService.enforce(action, requester);
  } catch (error) {
    if (!(error instanceof TooManyRequestsError)) throw error;
    const { name, message } = error;
    throw APIError.from('TOO_MANY_REQUESTS', { code: name, message });
  }
};

/**
 * A browser that signed in before has its own count, so a stranger who tries
 * many passwords cannot lock the owner out.
 */
const getKnownBrowser = async (
  { getSignedCookie, context }: GenericEndpointContext,
  emailHash: string,
): Promise<string | undefined> => {
  const { name } = context.createAuthCookie(KNOWN_BROWSER_COOKIE);
  const knownBrowser = await getSignedCookie(name, context.secret);
  return knownBrowser && knownBrowser.startsWith(`${emailHash}.`)
    ? knownBrowser
    : undefined;
};

const protectUser = async (check: () => Promise<void>) => {
  try {
    await check();
  } catch (error) {
    if (
      error instanceof AdminRoleRequiredError ||
      error instanceof OwnAdminRoleError ||
      error instanceof UserHasAppointmentHistoryError ||
      error instanceof UserHasOrdersError ||
      error instanceof UserHasReviewedReturnsError ||
      error instanceof UserHasUpcomingAppointmentsError
    ) {
      const { name, message } = error;
      throw APIError.from('CONFLICT', { code: name, message });
    }
    throw error;
  }
};

const getStaffSession = ({
  session,
  user,
}: NonNullable<GenericEndpointContext['context']['session']>) => ({
  role: typeof user.role === 'string' ? user.role : null,
  createdAt: session.createdAt,
});

/** The role comes from the database here, before the two-step rule changes it. */
const requireProvenStaff = ({
  session,
  user: { role, twoFactorEnabled },
}: NonNullable<Awaited<ReturnType<typeof getSessionFromCtx>>>) => {
  if (isTwoStepSetupPending({ role, twoFactorEnabled })) {
    const { name, message } = new TwoStepSetupRequiredError();
    throw APIError.from('FORBIDDEN', { code: name, message });
  }
  if (isStaffSessionOver({ role, createdAt: session.createdAt }))
    throw APIError.from('UNAUTHORIZED', BASE_ERROR_CODES.SESSION_EXPIRED);
  if (isPasswordConfirmationPending(session)) {
    const { name, message } = new PasswordConfirmationRequiredError();
    throw APIError.from('FORBIDDEN', { code: name, message });
  }
};

interface AnsweredEndpointContext extends GenericEndpointContext {
  context: GenericEndpointContext['context'] & { returned?: unknown };
}

const getPendingUserId = async ({
  path,
  body,
  context: { internalAdapter, password, returned },
}: AnsweredEndpointContext): Promise<string | undefined> => {
  if (path === '/sign-up/email') {
    const { data } = signUpAnswerSchema.safeParse(returned);
    return data?.user.id;
  }

  const isUnconfirmedSignIn =
    path === '/sign-in/email' &&
    isAPIError(returned) &&
    returned.body?.code === BASE_ERROR_CODES.EMAIL_NOT_VERIFIED.code;
  if (!isUnconfirmedSignIn) return;

  const login = parseBody(loginSchema, body);
  const pendingUser = await internalAdapter.findUserByEmail(
    login.email.toLowerCase(),
    { includeAccounts: true },
  );
  const hash = pendingUser?.accounts.find(
    ({ providerId }) => providerId === 'credential',
  )?.password;
  if (!hash) return;

  const isPasswordValid = await password.verify({
    hash,
    password: login.password,
  });
  return isPasswordValid ? pendingUser?.user.id : undefined;
};

const acceptSignIn = async (ctx: AnsweredEndpointContext) => {
  const { path, body, context } = ctx;
  const isNewPassword = path === '/email-otp/reset-password';
  if (path !== '/sign-in/email' && !isNewPassword) return;
  if (isAPIError(context.returned)) return;

  const { email } = parseBody(forgotPasswordSchema, body);
  const emailHash = hashEmail(email, context);
  const knownBrowser = await getKnownBrowser(ctx, emailHash);
  if (knownBrowser) await requestLimitService.reset('sign-in', knownBrowser);
  if (!knownBrowser || isNewPassword)
    await requestLimitService.reset('sign-in', emailHash);
  if (knownBrowser || isNewPassword) return;

  const { name, attributes } = context.createAuthCookie(KNOWN_BROWSER_COOKIE, {
    maxAge: KNOWN_BROWSER_EXPIRY_SECONDS,
  });
  await ctx.setSignedCookie(
    name,
    `${emailHash}.${crypto.randomUUID()}`,
    context.secret,
    attributes,
  );
};

const inviteCreatedUser = async ({
  path,
  headers,
  context,
}: AnsweredEndpointContext) => {
  if (path !== '/admin/create-user') return;

  const { success, data } = createdUserSchema.safeParse(context.returned);
  if (!success) return;

  const locale = resolveLocale(headers?.get(LOCALE_HEADER));
  try {
    await sendRequiredEmail({
      to: data.user.email,
      subject: await getInvitationEmailSubject(COMPANY_NAME, locale),
      react: await InvitationEmail({
        companyName: COMPANY_NAME,
        name: data.user.name,
        createPasswordUrl: getPageUrl('/forgot-password', locale, context),
        locale,
      }),
    });
  } catch (error) {
    reportError('Error sending an invitation:', error);
  }
};

/**
 * The person proves nothing when an administrator changes the email, so the
 * old address is told and whoever was signed in has to sign in again.
 */
const reportEmailChange = async ({
  path,
  context: { returned, session, internalAdapter },
}: AnsweredEndpointContext) => {
  if (path !== '/admin/update-user' || !session) return;

  const oldEmail = await previousEmail.get();
  const { success, data: person } = updatedUserSchema.safeParse(returned);
  if (!success || !oldEmail || person.email === oldEmail) return;

  const { id, name, email, role } = person;
  const isCustomer = role === 'USER';
  await activityService.record({
    action: 'USER_EMAIL_CHANGED',
    staffId: session.user.id,
    entityId: id,
    entityName: isCustomer ? undefined : name,
    previousValue: isCustomer ? undefined : oldEmail,
    newValue: isCustomer ? undefined : email,
  });

  const openSessions = await internalAdapter.listSessions(id);
  const otherTokens = openSessions
    .map(({ token }) => token)
    .filter((token) => token !== session.session.token);
  if (otherTokens.length > 0) await internalAdapter.deleteSessions(otherTokens);

  const locale = resolveLocale(person.locale);
  try {
    await sendEmail({
      to: oldEmail,
      subject: await getEmailChangedEmailSubject(COMPANY_NAME, locale),
      react: await EmailChangedEmail({
        companyName: COMPANY_NAME,
        name,
        locale,
      }),
    });
  } catch (error) {
    reportError('Error sending the notice of a changed email:', error);
  }
};

/** The owner has to know, because it may be somebody else with the session. */
const reportSecurityChange = async ({
  path,
  body,
  context,
}: AnsweredEndpointContext) => {
  const change = (await isTwoStepTurnedOn.get())
    ? 'two-step-on'
    : SECURITY_CHANGES[path];
  if (!change || isAPIError(context.returned)) return;

  const owner =
    path === '/email-otp/reset-password'
      ? await context.internalAdapter.findUserByEmail(
          parseBody(forgotPasswordSchema, body).email,
        )
      : context.session;
  const { success, data: person } = updatedUserSchema.safeParse(owner?.user);
  if (!success) return;

  const { name, email } = person;
  const locale = resolveLocale(person.locale);
  const resetPasswordUrl = getPageUrl('/forgot-password', locale, context);
  after(async () => {
    try {
      await sendEmail({
        to: email,
        subject: await getSecurityNoticeEmailSubject(
          change,
          COMPANY_NAME,
          locale,
        ),
        react: await SecurityNoticeEmail({
          companyName: COMPANY_NAME,
          name,
          change,
          resetPasswordUrl,
          locale,
        }),
      });
    } catch (error) {
      reportError('Error sending a security notice:', error);
    }
  });
};

export const auth = betterAuth({
  appName: COMPANY_NAME,
  baseURL: {
    allowedHosts: AUTH_ALLOWED_HOSTS[environment],
    fallback: PRODUCTION_URL,
  },
  disabledPaths:
    environment === 'production'
      ? [...UNUSED_AUTH_PATHS, ...API_REFERENCE_PATHS]
      : UNUSED_AUTH_PATHS,
  database: drizzleAdapter(db, {
    provider: 'pg',
    usePlural: true,
    transaction: true,
  }),
  user: {
    additionalFields: {
      role: {
        type: [...userRoles],
        required: true,
        defaultValue: 'USER',
        input: false,
      },
      locale: {
        type: [...routing.locales],
        required: false,
        validator: { input: localeSchema },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    revokeSessionsOnPasswordReset: true,
    onExistingUserSignUp: async ({ user }, request) => {
      const locale = resolveLocale(request?.headers.get(LOCALE_HEADER));
      const { context } = getCurrentAuthEndpointContext();

      await sendRequiredEmail({
        to: user.email,
        subject: await getAccountExistsEmailSubject(COMPANY_NAME, locale),
        react: await AccountExistsEmail({
          companyName: COMPANY_NAME,
          loginUrl: getPageUrl('/login', locale, context),
          resetPasswordUrl: getPageUrl('/forgot-password', locale, context),
          locale,
        }),
      });
    },
    customSyntheticUser: ({ coreFields, additionalFields, id }) => ({
      ...coreFields,
      role: 'USER',
      banned: false,
      banReason: null,
      banExpires: null,
      locale: null,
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
    beforeEmailVerification: async ({ id, emailVerified }) => {
      if (emailVerified) return;

      const ctx = getCurrentAuthEndpointContext();
      const { createAuthCookie, internalAdapter, secret } = ctx.context;
      const { name } = createAuthCookie(PENDING_REGISTRATION_COOKIE);
      const pendingUserId = await ctx.getSignedCookie?.(name, secret);
      if (pendingUserId === id) return;

      const unprovenAccounts = await internalAdapter.findAccounts(id);
      await Promise.all(
        unprovenAccounts.map((account) =>
          internalAdapter.deleteAccount(account.id),
        ),
      );
    },
  },
  rateLimit: {
    storage: 'database',
  },
  advanced: {
    database: { joins: true },
  },
  databaseHooks: {
    user: {
      create: {
        after: async ({ id, name, role }, ctx) => {
          const adminId = ctx?.context.session?.user.id;
          if (!adminId || ctx.path !== '/admin/create-user') return;

          await activityService.record({
            action: 'USER_ROLE_CHANGED',
            staffId: adminId,
            entityId: id,
            entityName: name,
            newValue: setUserRoleSchema.shape.role.parse(role),
          });
        },
      },
      update: {
        before: async ({ role, banned, twoFactorEnabled }, ctx) => {
          if (twoFactorEnabled && ctx?.context.session) {
            const { internalAdapter, session } = ctx.context;
            await internalAdapter.deleteUserSessions(session.user.id);
            await isTwoStepTurnedOn.set(true);
          }
          const isSuspensionChange = typeof banned === 'boolean';
          if (!role && !isSuspensionChange) return;

          const adminId = ctx?.context.session?.user.id;
          if (!adminId) throw APIError.fromStatus('UNAUTHORIZED');

          if (role) {
            const roleChange = parseBody(setUserRoleSchema, {
              userId: ctx.body?.userId,
              role,
            });
            await protectUser(() =>
              userService.changeRole(roleChange, adminId),
            );
          }
          if (!isSuspensionChange) return { data: { role: undefined } };

          const { userId, banReason } = parseBody(suspendUserSchema, ctx.body);
          await protectUser(() =>
            userService.changeSuspension(userId, banned, adminId),
          );
          return {
            data: {
              role: undefined,
              banned: undefined,
              banReason: (banned && banReason) || null,
              banExpires: null,
            },
          };
        },
      },
      delete: {
        after: async ({ id, name, role }, ctx) => {
          const adminId = ctx?.context.session?.user.id;
          if (!adminId || ctx.path !== '/admin/remove-user') return;

          await activityService.record({
            action: 'USER_DELETED',
            staffId: adminId,
            entityId: id,
            entityName: role === 'USER' ? undefined : name,
            previousValue: setUserRoleSchema.shape.role.parse(role),
          });
        },
      },
    },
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
      if (ctx.path && BOT_CHECKED_AUTH_PATHS.includes(ctx.path))
        await rejectBots();

      if (ctx.path && NEW_PASSWORD_PATHS.includes(ctx.path)) {
        const { success, data } = newPasswordSchema.safeParse(
          ctx.body?.newPassword ?? ctx.body?.password,
        );
        if (success && (await isLeakedPassword(data)))
          throw APIError.from('BAD_REQUEST', {
            code: 'PASSWORD_COMPROMISED',
            message: 'The password appears in a public leak',
          });
      }

      const { success: hasEmail, data: person } =
        forgotPasswordSchema.safeParse(ctx.body);
      if (hasEmail && ctx.path === '/sign-in/email') {
        const emailHash = hashEmail(person.email, ctx.context);
        const knownBrowser = await getKnownBrowser(ctx, emailHash);
        await limitRequests('sign-in', knownBrowser ?? emailHash);
        await signInEmailHash.set(emailHash);
      }
      if (hasEmail && ctx.path && CODE_EMAIL_PATHS.includes(ctx.path))
        await limitRequests('code-email', hashEmail(person.email, ctx.context));

      if (ctx.path === '/sign-up/email') {
        const { name } = parseBody(updateProfileSchema, ctx.body);
        const { success, data } = signUpSchema.safeParse(ctx.body);
        if (success) await userService.deleteUnconfirmed(data.email);
        return { context: { body: { name } } };
      }

      if (ctx.path === '/update-user') {
        const profile = parseBody(updateProfileSchema.partial(), ctx.body);
        return { context: { body: profile } };
      }

      if (ctx.path === '/email-otp/request-email-change') {
        const { success, data } = changeEmailSchema.safeParse(ctx.body);
        if (success && (await getSessionFromCtx(ctx))) {
          await limitRequests(
            'code-email',
            hashEmail(data.newEmail, ctx.context),
          );
          await userService.deleteUnconfirmed(data.newEmail);
        }
        return;
      }

      if (ctx.path && PASSKEY_CHANGE_PATHS.includes(ctx.path)) {
        const session = await getSessionFromCtx(ctx);
        if (!session) return;
        if (session.user.role === 'USER')
          throw APIError.fromStatus('FORBIDDEN');
        requireProvenStaff(session);
        return;
      }

      if (!ctx.path?.startsWith('/admin/')) return;

      const session = await getSessionFromCtx(ctx);
      if (session?.user.role !== 'ADMIN') return;
      requireProvenStaff(session);

      if (ctx.path === '/admin/create-user') {
        const { name } = parseBody(
          createUserSchema.pick({ name: true }).extend({
            password: z.never().optional(),
            data: newUserFieldsSchema,
          }),
          ctx.body,
        );
        return { context: { body: { name } } };
      }

      if (ctx.path === '/admin/update-user') {
        const {
          userId,
          data: { name, email },
        } = parseBody(adminUserUpdateSchema, ctx.body);
        if (email) {
          const person = await ctx.context.internalAdapter.findUserById(userId);
          await previousEmail.set(person?.email ?? null);
        }
        return { context: { body: { data: { name } } } };
      }

      if (ctx.path === '/admin/remove-user') {
        const { userId } = parseBody(removeUserSchema, ctx.body);
        await protectUser(() => userService.checkDeletion(userId));
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path === '/get-session') {
        const { session: openSession, internalAdapter } = ctx.context;
        if (!openSession || !isStaffSessionOver(getStaffSession(openSession)))
          return;
        await internalAdapter.deleteSession(openSession.session.token);
        deleteSessionCookie(ctx);
        return ctx.json(null);
      }

      const pendingUserId = await getPendingUserId(ctx);
      if (pendingUserId) {
        const { createAuthCookie, secret } = ctx.context;
        const { name, attributes } = createAuthCookie(
          PENDING_REGISTRATION_COOKIE,
          { maxAge: PENDING_REGISTRATION_EXPIRY_SECONDS },
        );
        await ctx.setSignedCookie(name, pendingUserId, secret, attributes);
      }

      await acceptSignIn(ctx);
      await inviteCreatedUser(ctx);
      await reportEmailChange(ctx);
      await reportSecurityChange(ctx);

      const emailError = await unsentEmailError.get();
      if (!emailError) return;

      const { name, message } = emailError;
      throw APIError.from(
        emailError instanceof TooManyRequestsError
          ? 'TOO_MANY_REQUESTS'
          : 'SERVICE_UNAVAILABLE',
        { code: name, message },
      );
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
      changeEmail: { enabled: true, verifyCurrentEmail: true },
      async sendVerificationOTP({ email, otp, type }, ctx) {
        const locale = resolveLocale(ctx?.request?.headers.get(LOCALE_HEADER));
        const isEmailVerification = type === 'email-verification';
        const isConfirmed =
          isEmailVerification && (await userService.isConfirmed(email));
        const purpose = isConfirmed ? 'current-email' : type;
        const message = {
          to: email,
          subject: await getVerificationEmailSubject(purpose, locale),
          react: await VerificationEmail({
            verificationCode: otp,
            companyName: COMPANY_NAME,
            purpose,
            locale,
          }),
        };

        if (isEmailVerification && !isConfirmed) {
          await limitSignInCodes();
          await sendRequiredEmail(message);
          return;
        }

        after(() => sendEmail(message));
      },
    }),
    admin({
      ac: accessControl,
      roles,
      defaultRole: 'USER',
      adminRoles: ['ADMIN'],
    }),
    twoFactor({ issuer: COMPANY_NAME }),
    passkey({
      rpID: PASSKEY_DOMAINS[environment],
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
    }),
    openAPI(),
    nextCookies(),
  ],
});
