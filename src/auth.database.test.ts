import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { auth } from '@/auth';
import { activityLogs } from '@/features/activity/schema';
import { therapeuticAppointments } from '@/features/appointments/schema';
import { UNUSED_AUTH_PATHS } from '@/features/auth/constants';
import { isLeakedPassword } from '@/features/auth/leaked-passwords';
import {
  accounts,
  passkeys,
  sessions,
  users,
  type User,
} from '@/features/auth/schema';
import { BotDetectedError } from '@/features/bot-check/errors';
import { botCheckService } from '@/features/bot-check/service';
import { orders } from '@/features/orders/schema';
import { requestLimits } from '@/features/request-limits/constants';
import { requestCounts } from '@/features/request-limits/schema';
import { db } from '@/lib/drizzle';
import { getAuthenticatorCode } from '@/test/authenticator-app';
import { createTestUser, resetDatabase } from '@/test/database/test-data';
import { createPasskeyDevice } from '@/test/passkey-device';

const { mockSendEmail } = vi.hoisted(() => ({ mockSendEmail: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: (task: () => unknown) => task(),
}));

vi.mock('@/features/auth/leaked-passwords', () => ({
  isLeakedPassword: vi.fn(),
}));

vi.mock('@/features/bot-check/service', () => ({
  botCheckService: { rejectBots: vi.fn() },
}));

vi.mock('@/lib/email', () => ({ sendEmail: mockSendEmail }));

vi.mock('@/components/email-templates/verification-email', () => ({
  getVerificationEmailSubject: (purpose: string) => purpose,
  VerificationEmail: ({ verificationCode }: { verificationCode: string }) =>
    verificationCode,
}));

vi.mock('@/components/email-templates/account-exists-email', () => ({
  getAccountExistsEmailSubject: () => 'account-exists',
  AccountExistsEmail: () => null,
}));

vi.mock('@/components/email-templates/email-changed-email', () => ({
  getEmailChangedEmailSubject: () => 'email-changed',
  EmailChangedEmail: () => null,
}));

vi.mock('@/components/email-templates/security-notice-email', () => ({
  getSecurityNoticeEmailSubject: (change: string) => `notice-${change}`,
  SecurityNoticeEmail: () => null,
}));

vi.mock('@/components/email-templates/invitation-email', () => ({
  getInvitationEmailSubject: () => 'invitation',
  InvitationEmail: () => null,
}));

const ORIGIN = 'http://localhost:3000';
const EMAIL = 'camila@example.com';
const PASSWORD = 'safe-password';
const registration = { name: 'Camila', email: EMAIL, password: PASSWORD };

const openBrowser = () => {
  const cookies = new Map<string, string>();

  return async (path: string, body?: object) => {
    const response = await auth.handler(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
          'content-type': 'application/json',
          origin: ORIGIN,
          cookie: [...cookies].map((cookie) => cookie.join('=')).join('; '),
        },
        body: body && JSON.stringify(body),
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const separator = pair.indexOf('=');
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    const text = await response.text();
    return { status: response.status, answer: text && JSON.parse(text) };
  };
};

const getStatus = async (
  { handler }: Pick<typeof auth, 'handler'>,
  path: string,
  method = 'GET',
) => {
  const { status } = await handler(
    new Request(`${ORIGIN}/api/auth${path}`, { method }),
  );
  return status;
};

const getLastEmail = () => mockSendEmail.mock.lastCall?.[0];

const signIn = { email: EMAIL, password: PASSWORD };

const signInAs = async (role: User['role']) => {
  const user = await createTestUser(role);
  await db
    .update(users)
    .set({ emailVerified: true })
    .where(eq(users.id, user.id));
  await db.insert(accounts).values({
    id: crypto.randomUUID(),
    accountId: user.id,
    providerId: 'credential',
    userId: user.id,
    password: await hashPassword(PASSWORD),
  });
  const send = openBrowser();
  await send('/sign-in/email', { email: user.email, password: PASSWORD });
  return { user, send };
};

const turnOnTwoSteps = async (send: ReturnType<typeof openBrowser>) => {
  const { answer } = await send('/two-factor/enable', { password: PASSWORD });
  const { status } = await send('/two-factor/verify-totp', {
    code: getAuthenticatorCode(answer.totpURI),
  });
  return { ...answer, status };
};

const signInAsAdmin = async () => {
  const admin = await signInAs('ADMIN');
  const { totpURI, backupCodes } = await turnOnTwoSteps(admin.send);
  return { ...admin, totpURI, backupCodes };
};

const findUser = async (id: string) => {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user;
};

beforeEach(async () => {
  await resetDatabase();
  mockSendEmail.mockReset();
  vi.mocked(isLeakedPassword).mockResolvedValue(false);
});

describe('registration', () => {
  test('the browser that registered confirms the email and keeps its password', async () => {
    const send = openBrowser();
    await send('/sign-up/email', registration);
    const { react: otp } = getLastEmail();

    const confirmation = await send('/email-otp/verify-email', {
      email: EMAIL,
      otp,
    });
    const nextSignIn = await openBrowser()('/sign-in/email', signIn);

    expect(confirmation.status).toBe(200);
    expect(nextSignIn.status).toBe(200);
  });

  test('a code confirmed in another browser removes the password somebody else chose', async () => {
    await openBrowser()('/sign-up/email', registration);
    const { react: otp } = getLastEmail();
    const owner = openBrowser();

    const confirmation = await owner('/email-otp/verify-email', {
      email: EMAIL,
      otp,
    });
    const { answer: session } = await owner('/get-session');
    const nextSignIn = await openBrowser()('/sign-in/email', signIn);

    expect(confirmation.status).toBe(200);
    expect(session.user.email).toBe(EMAIL);
    expect(nextSignIn.status).toBe(401);
    expect(await db.$count(accounts)).toBe(0);
  });

  test('another browser that knows the password keeps it', async () => {
    await openBrowser()('/sign-up/email', registration);
    const send = openBrowser();

    const unconfirmed = await send('/sign-in/email', signIn);
    const { react: otp } = getLastEmail();
    await send('/email-otp/verify-email', { email: EMAIL, otp });
    const nextSignIn = await openBrowser()('/sign-in/email', signIn);

    expect(unconfirmed.answer.code).toBe('EMAIL_NOT_VERIFIED');
    expect(nextSignIn.status).toBe(200);
  });

  test('a code never opens a session for an email that was already confirmed', async () => {
    const { user } = await signInAs('USER');
    const visitor = openBrowser();
    await visitor('/email-otp/send-verification-otp', {
      email: user.email,
      type: 'email-verification',
    });
    const { react: otp } = getLastEmail();

    const { status, answer } = await visitor('/email-otp/verify-email', {
      email: user.email,
      otp,
    });

    expect(status).toBe(200);
    expect(answer.token).toBeNull();
    expect((await visitor('/get-session')).answer).toBeNull();
  });

  test('the last registration replaces an unconfirmed one', async () => {
    await openBrowser()('/sign-up/email', registration);
    await openBrowser()('/sign-up/email', {
      ...registration,
      name: 'Second person',
    });

    const people = await db.select().from(users);
    expect(people.map(({ name }) => name)).toEqual(['Second person']);
  });

  test('nobody can register as an administrator', async () => {
    await openBrowser()('/sign-up/email', { ...registration, role: 'ADMIN' });

    expect(await db.$count(users, eq(users.role, 'ADMIN'))).toBe(0);
  });

  test('says when the code could not be sent', async () => {
    mockSendEmail.mockRejectedValue(new Error('provider is down'));

    const { status, answer } = await openBrowser()(
      '/sign-up/email',
      registration,
    );

    expect(status).toBe(503);
    expect(answer.code).toBe('EmailNotSentError');
  });

  test('does not reveal that an email already has an account', async () => {
    const { user } = await signInAs('USER');

    const existing = await openBrowser()('/sign-up/email', {
      ...registration,
      email: user.email,
    });
    expect(getLastEmail()).toMatchObject({
      to: user.email,
      subject: 'account-exists',
    });
    const created = await openBrowser()('/sign-up/email', registration);

    expect(existing.status).toBe(created.status);
    expect(Object.keys(existing.answer.user).toSorted()).toEqual(
      Object.keys(created.answer.user).toSorted(),
    );
    expect(existing.answer.user.locale).toBe(created.answer.user.locale);
  });
});

describe('language', () => {
  test('a person saves the language of their emails', async () => {
    const { user, send } = await signInAs('USER');

    const saved = await send('/update-user', { locale: 'es' });
    const unknown = await send('/update-user', { locale: 'fr' });
    const { answer: session } = await send('/get-session');

    expect(saved.status).toBe(200);
    expect(unknown).toMatchObject({
      status: 400,
      answer: { code: 'VALIDATION_ERROR' },
    });
    expect(session.user.locale).toBe('es');
    expect(await findUser(user.id)).toMatchObject({ locale: 'es' });
  });

  test.each(['es', 'fr'])(
    'registering with the language %s does not reveal that an email has an account',
    async (locale) => {
      const { user } = await signInAs('USER');

      const existing = await openBrowser()('/sign-up/email', {
        ...registration,
        email: user.email,
        locale,
      });
      const created = await openBrowser()('/sign-up/email', {
        ...registration,
        locale,
      });

      expect(existing.status).toBe(created.status);
      expect(existing.answer.user?.locale).toBe(created.answer.user?.locale);
    },
  );
});

describe('passwords', () => {
  test('a person whose old password was removed creates a new one with a code', async () => {
    const { user } = await signInAs('USER');
    await db
      .update(accounts)
      .set({ password: null })
      .where(eq(accounts.userId, user.id));
    const visitor = openBrowser();
    const login = { email: user.email, password: PASSWORD };

    const before = await visitor('/sign-in/email', login);
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();
    const reset = await visitor('/email-otp/reset-password', { ...login, otp });
    const after = await visitor('/sign-in/email', login);

    expect(before.status).toBe(401);
    expect(before.answer.code).toBe('INVALID_EMAIL_OR_PASSWORD');
    expect(reset.status).toBe(200);
    expect(after.status).toBe(200);
  });

  test('a leaked password does not use up the reset code', async () => {
    const { user } = await signInAs('USER');
    const visitor = openBrowser();
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();
    const reset = { email: user.email, otp, password: 'another-password' };
    vi.mocked(isLeakedPassword).mockResolvedValueOnce(true);

    const leaked = await visitor('/email-otp/reset-password', reset);
    const accepted = await visitor('/email-otp/reset-password', reset);

    expect(leaked.answer.code).toBe('PASSWORD_COMPROMISED');
    expect(accepted.status).toBe(200);
  });

  test('rejects a leaked password', async () => {
    vi.mocked(isLeakedPassword).mockResolvedValue(true);

    const { status, answer } = await openBrowser()(
      '/sign-up/email',
      registration,
    );

    expect(status).toBe(400);
    expect(answer.code).toBe('PASSWORD_COMPROMISED');
    expect(await db.$count(users)).toBe(0);
  });

  test('a new password closes the open sessions', async () => {
    const { user, send } = await signInAs('USER');
    const visitor = openBrowser();
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();

    const reset = await visitor('/email-otp/reset-password', {
      email: user.email,
      otp,
      password: 'another-password',
    });

    expect(reset.status).toBe(200);
    expect((await send('/get-session')).answer).toBeNull();
  });
});

describe('administration', () => {
  test.each(['USER', 'EMPLOYEE', 'THERAPIST'] as const)(
    '%s cannot change a role, edit or delete anybody',
    async (role) => {
      const { user, send } = await signInAs(role);

      const answers = await Promise.all([
        send('/admin/update-user', {
          userId: user.id,
          data: { role: 'ADMIN' },
        }),
        send('/admin/remove-user', { userId: user.id }),
      ]);

      expect(answers.map(({ status }) => status)).toEqual([403, 403]);
      expect(await findUser(user.id)).toMatchObject({ role });
    },
  );

  test('an administrator changes the role of another person', async () => {
    const { send } = await signInAsAdmin();
    const person = await createTestUser('USER');

    const { status } = await send('/admin/update-user', {
      userId: person.id,
      data: { name: 'New name', email: person.email, role: 'EMPLOYEE' },
    });

    expect(status).toBe(200);
    expect(await findUser(person.id)).toMatchObject({
      name: 'New name',
      role: 'EMPLOYEE',
    });
  });

  test('records a new account created with a role', async () => {
    const { user, send } = await signInAsAdmin();

    await send('/admin/create-user', {
      name: registration.name,
      email: EMAIL,
      role: 'EMPLOYEE',
    });
    await openBrowser()('/sign-up/email', {
      ...registration,
      email: 'visitor@example.com',
    });

    expect(await db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        action: 'USER_ROLE_CHANGED',
        staffId: user.id,
        staffName: user.name,
        entityName: registration.name,
        previousValue: null,
        newValue: 'EMPLOYEE',
      }),
    ]);
  });

  test('an invited person chooses the first password', async () => {
    const { send } = await signInAsAdmin();
    await send('/admin/create-user', {
      name: registration.name,
      email: EMAIL,
      role: 'EMPLOYEE',
      data: { emailVerified: true },
    });
    expect(getLastEmail()).toMatchObject({ to: EMAIL, subject: 'invitation' });
    const visitor = openBrowser();
    const beforePassword = await visitor('/sign-in/email', signIn);

    await visitor('/email-otp/request-password-reset', { email: EMAIL });
    const { react: otp } = getLastEmail();
    const reset = await visitor('/email-otp/reset-password', {
      email: EMAIL,
      otp,
      password: PASSWORD,
    });
    const afterPassword = await visitor('/sign-in/email', signIn);

    expect(beforePassword.status).toBe(401);
    expect(reset.status).toBe(200);
    expect(afterPassword.status).toBe(200);
  });

  test('administrators cannot remove their own role', async () => {
    const { user, send } = await signInAsAdmin();

    const { status, answer } = await send('/admin/update-user', {
      userId: user.id,
      data: { role: 'USER' },
    });

    expect(status).toBe(409);
    expect(answer.code).toBe('OwnAdminRoleError');
    expect(await findUser(user.id)).toMatchObject({ role: 'ADMIN' });
  });

  test('suspending an account closes it until it is reactivated', async () => {
    const { user: admin, send } = await signInAsAdmin();
    const { user: employee, send: sendAsEmployee } = await signInAs('EMPLOYEE');
    const credentials = { email: employee.email, password: PASSWORD };

    const suspension = await send('/admin/ban-user', {
      userId: employee.id,
      banReason: 'Left the team',
      banExpiresIn: 60,
    });

    expect(suspension.status).toBe(200);
    expect(await findUser(employee.id)).toMatchObject({
      banned: true,
      banReason: 'Left the team',
      banExpires: null,
      role: 'EMPLOYEE',
    });
    expect((await sendAsEmployee('/get-session')).answer).toBeNull();
    expect(await openBrowser()('/sign-in/email', credentials)).toMatchObject({
      status: 403,
      answer: { code: 'BANNED_USER' },
    });

    const reactivation = await send('/admin/unban-user', {
      userId: employee.id,
    });

    expect(reactivation.status).toBe(200);
    expect(await findUser(employee.id)).toMatchObject({
      banned: false,
      banReason: null,
    });
    const { status } = await openBrowser()('/sign-in/email', credentials);
    expect(status).toBe(200);
    const activity = await db
      .select()
      .from(activityLogs)
      .orderBy(activityLogs.createdAt);
    expect(activity).toEqual(
      ['USER_SUSPENDED', 'USER_REACTIVATED'].map((action) =>
        expect.objectContaining({
          action,
          staffId: admin.id,
          entityId: employee.id,
          entityName: employee.name,
        }),
      ),
    );
  });

  test('a customer with an upcoming appointment cannot be suspended', async () => {
    const { send } = await signInAsAdmin();
    const customer = await createTestUser('USER');
    const therapist = await createTestUser('THERAPIST');
    await db.insert(therapeuticAppointments).values({
      therapistId: therapist.id,
      customerId: customer.id,
      appointmentDate: '2999-01-07',
      hour: 10,
      priceCents: 1_000,
    });

    const { status, answer } = await send('/admin/ban-user', {
      userId: customer.id,
    });

    expect(status).toBe(409);
    expect(answer.code).toBe('UserHasUpcomingAppointmentsError');
    expect(await findUser(customer.id)).toMatchObject({ banned: false });
    expect(await db.$count(activityLogs)).toBe(0);
  });

  test.each<object>([
    { emailVerified: false },
    { twoFactorEnabled: false },
    { banned: true },
    { name: 'New name', createdAt: '2020-01-01' },
  ])('an administrator cannot write %o in an account', async (data) => {
    const { send } = await signInAsAdmin();
    const { user } = await signInAs('EMPLOYEE');
    const before = await findUser(user.id);

    const update = await send('/admin/update-user', { userId: user.id, data });
    const creation = await send('/admin/create-user', {
      name: 'Camila',
      email: EMAIL,
      role: 'USER',
      data,
    });

    expect([update.status, creation.status]).toEqual([400, 400]);
    expect(await findUser(user.id)).toEqual(before);
    expect(await db.$count(users)).toBe(2);
  });

  test('changing the email of the staff is recorded, announced and closes its sessions', async () => {
    const { user: admin, send } = await signInAsAdmin();
    const { user, send: sendAsEmployee } = await signInAs('EMPLOYEE');
    mockSendEmail.mockClear();

    const { status } = await send('/admin/update-user', {
      userId: user.id,
      data: { name: user.name, email: 'New@Example.com', role: 'EMPLOYEE' },
    });

    expect(status).toBe(200);
    expect(await db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        action: 'USER_EMAIL_CHANGED',
        staffId: admin.id,
        entityId: user.id,
        entityName: user.name,
        previousValue: user.email,
        newValue: 'new@example.com',
      }),
    ]);
    expect(mockSendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: user.email, subject: 'email-changed' }),
    );
    expect((await sendAsEmployee('/get-session')).answer).toBeNull();
    expect((await send('/get-session')).answer).not.toBeNull();
  });

  test('the activity does not store the addresses of a customer', async () => {
    const { send } = await signInAsAdmin();
    const customer = await createTestUser('USER');
    mockSendEmail.mockRejectedValueOnce(new Error('Resend is down'));
    const consoleErrorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const { status } = await send('/admin/update-user', {
      userId: customer.id,
      data: { email: EMAIL },
    });

    expect(status).toBe(200);
    expect(await db.select().from(activityLogs)).toEqual([
      expect.objectContaining({
        action: 'USER_EMAIL_CHANGED',
        entityName: null,
        previousValue: null,
        newValue: null,
      }),
    ]);
    expect(consoleErrorSpy).toHaveBeenCalledOnce();
    consoleErrorSpy.mockRestore();
  });

  test('administrators who change their own email stay in this browser', async () => {
    const { user, send } = await signInAsAdmin();

    await send('/admin/update-user', {
      userId: user.id,
      data: { email: EMAIL },
    });

    expect((await send('/get-session')).answer.user.email).toBe(EMAIL);
  });

  test('saving the same email changes nothing', async () => {
    const { send } = await signInAsAdmin();
    const { user, send: sendAsEmployee } = await signInAs('EMPLOYEE');
    mockSendEmail.mockClear();

    await send('/admin/update-user', {
      userId: user.id,
      data: { name: 'New name', email: user.email },
    });

    expect(await db.$count(activityLogs)).toBe(0);
    expect(mockSendEmail).not.toHaveBeenCalled();
    expect((await sendAsEmployee('/get-session')).answer).not.toBeNull();
  });

  test('the activity of a suspended customer does not store the name', async () => {
    const { send } = await signInAsAdmin();
    const customer = await createTestUser('USER');

    await send('/admin/ban-user', { userId: customer.id });

    expect(await db.select().from(activityLogs)).toEqual([
      expect.objectContaining({ action: 'USER_SUSPENDED', entityName: null }),
    ]);
  });

  test.each([
    { role: 'THERAPIST', entityName: 'Test Person' },
    { role: 'USER', entityName: null },
  ] as const)(
    'records who deleted an account with the role $role',
    async ({ role, entityName }) => {
      const { user, send } = await signInAsAdmin();
      const person = await createTestUser(role);

      const { status } = await send('/admin/remove-user', {
        userId: person.id,
      });

      expect(status).toBe(200);
      expect(await findUser(person.id)).toBeUndefined();
      expect(await db.select().from(activityLogs)).toEqual([
        expect.objectContaining({
          action: 'USER_DELETED',
          staffId: user.id,
          staffName: user.name,
          entityId: person.id,
          entityName,
          previousValue: role,
          newValue: null,
        }),
      ]);
    },
  );

  test('a registration that replaces another one is not activity of the staff', async () => {
    await openBrowser()('/sign-up/email', registration);
    await openBrowser()('/sign-up/email', registration);

    expect(await db.select().from(activityLogs)).toEqual([]);
  });

  test('a customer with orders cannot be deleted', async () => {
    const { send } = await signInAsAdmin();
    const customer = await createTestUser('USER');
    await db
      .insert(orders)
      .values({ userId: customer.id, totalCents: 2_650, status: 'PENDING' });

    const { status, answer } = await send('/admin/remove-user', {
      userId: customer.id,
    });

    expect(status).toBe(409);
    expect(answer.code).toBe('UserHasOrdersError');
    expect(await findUser(customer.id)).toBeDefined();
  });
});

describe('two-step sign-in', () => {
  test('an administrator without it cannot manage people', async () => {
    const { send } = await signInAs('ADMIN');
    const person = await createTestUser('USER');

    const { status, answer } = await send('/admin/remove-user', {
      userId: person.id,
    });

    expect(status).toBe(403);
    expect(answer.code).toBe('TwoStepSetupRequiredError');
    expect(await findUser(person.id)).toBeDefined();
  });

  test('the password alone does not open a session', async () => {
    const { user, totpURI } = await signInAsAdmin();
    const send = openBrowser();

    const password = await send('/sign-in/email', {
      email: user.email,
      password: PASSWORD,
    });
    const beforeCode = await send('/get-session');
    const wrong = await send('/two-factor/verify-totp', { code: '000000' });
    const correct = await send('/two-factor/verify-totp', {
      code: getAuthenticatorCode(totpURI),
    });
    const afterCode = await send('/get-session');

    expect(password.answer.twoFactorRedirect).toBe(true);
    expect(beforeCode.answer).toBeNull();
    expect(wrong.answer.code).toBe('INVALID_CODE');
    expect(correct.status).toBe(200);
    expect(afterCode.answer.user.id).toBe(user.id);
  });

  test('a backup code works only once', async () => {
    const { user, backupCodes } = await signInAsAdmin();
    const useCode = async () => {
      const send = openBrowser();
      await send('/sign-in/email', { email: user.email, password: PASSWORD });
      const { status } = await send('/two-factor/verify-backup-code', {
        code: backupCodes[0],
      });
      return status;
    };

    expect(await useCode()).toBe(200);
    expect(await useCode()).toBe(401);
  });

  test('turning it on closes the other sessions and keeps this one', async () => {
    const { user, send } = await signInAs('ADMIN');
    const otherDevice = openBrowser();
    await otherDevice('/sign-in/email', {
      email: user.email,
      password: PASSWORD,
    });

    const { status } = await turnOnTwoSteps(send);

    expect(status).toBe(200);
    expect((await otherDevice('/get-session')).answer).toBeNull();
    expect((await send('/get-session')).answer.user.twoFactorEnabled).toBe(
      true,
    );
  });

  test('nobody can turn it on or off without the password', async () => {
    const { user, send } = await signInAsAdmin();

    const answers = await Promise.all([
      send('/two-factor/disable', { password: 'wrong-password' }),
      send('/update-user', { twoFactorEnabled: false }),
    ]);

    expect(answers.map(({ status }) => status)).not.toContain(200);
    expect(await findUser(user.id)).toMatchObject({ twoFactorEnabled: true });
  });

  test('a new password does not skip the code', async () => {
    const { user } = await signInAsAdmin();
    const visitor = openBrowser();
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();
    const password = 'another-password';
    await visitor('/email-otp/reset-password', {
      email: user.email,
      otp,
      password,
    });

    const { answer } = await visitor('/sign-in/email', {
      email: user.email,
      password,
    });

    expect(answer.twoFactorRedirect).toBe(true);
    expect((await visitor('/get-session')).answer).toBeNull();
  });
});

describe('security notices', () => {
  const getNotices = () =>
    mockSendEmail.mock.calls
      .map(([{ to, subject }]) => ({ to, subject }))
      .filter(({ subject }) => subject.startsWith('notice-'));

  test('tells the owner about every change of two-step sign-in', async () => {
    const { user, send, totpURI } = await signInAsAdmin();
    const browser = openBrowser();
    await browser('/sign-in/email', { email: user.email, password: PASSWORD });
    await browser('/two-factor/verify-totp', {
      code: getAuthenticatorCode(totpURI),
    });
    await send('/two-factor/generate-backup-codes', { password: PASSWORD });
    await send('/two-factor/disable', { password: PASSWORD });

    expect(getNotices()).toEqual([
      { to: user.email, subject: 'notice-two-step-on' },
      { to: user.email, subject: 'notice-backup-codes' },
      { to: user.email, subject: 'notice-two-step-off' },
    ]);
  });

  test('tells the owner about a new password, from the account or with a code', async () => {
    const { user, send } = await signInAs('USER');
    await send('/change-password', {
      currentPassword: PASSWORD,
      newPassword: 'another-password',
    });
    const visitor = openBrowser();
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();
    await visitor('/email-otp/reset-password', {
      email: user.email.toUpperCase(),
      otp,
      password: 'third-password',
    });

    expect(getNotices()).toEqual([
      { to: user.email, subject: 'notice-password' },
      { to: user.email, subject: 'notice-password' },
    ]);
  });

  test('the request cannot send the notice to somebody else', async () => {
    const other = await createTestUser('USER');
    const { user, send } = await signInAsAdmin();
    mockSendEmail.mockClear();

    await send('/two-factor/disable', {
      password: PASSWORD,
      email: other.email,
    });

    expect(getNotices()).toEqual([
      { to: user.email, subject: 'notice-two-step-off' },
    ]);
  });

  test('says nothing when the change was rejected', async () => {
    const { user, send } = await signInAsAdmin();
    mockSendEmail.mockClear();

    await send('/two-factor/disable', { password: 'wrong-password' });
    await send('/two-factor/generate-backup-codes', { password: 'wrong' });
    await send('/change-password', {
      currentPassword: 'wrong-password',
      newPassword: 'another-password',
    });
    await openBrowser()('/email-otp/reset-password', {
      email: user.email,
      otp: '000000',
      password: 'another-password',
    });

    expect(getNotices()).toEqual([]);
  });

  test('the change stays when the notice cannot be sent', async () => {
    const { user, send } = await signInAs('USER');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockSendEmail.mockRejectedValue(new Error('Resend is down'));

    const { status } = await send('/change-password', {
      currentPassword: PASSWORD,
      newPassword: 'another-password',
    });
    mockSendEmail.mockReset();
    const nextSignIn = await openBrowser()('/sign-in/email', {
      email: user.email,
      password: 'another-password',
    });

    expect(status).toBe(200);
    expect(nextSignIn.status).toBe(200);
  });
});

describe('bot check', () => {
  test.each([
    { path: '/sign-up/email', body: registration },
    { path: '/email-otp/request-password-reset', body: { email: EMAIL } },
  ])('a bot gets no email from $path', async ({ path, body }) => {
    vi.mocked(botCheckService.rejectBots).mockRejectedValueOnce(
      new BotDetectedError(),
    );

    const { status, answer } = await openBrowser()(path, body);

    expect(status).toBe(403);
    expect(answer).toMatchObject({ code: 'BotDetectedError' });
    expect(mockSendEmail).not.toHaveBeenCalled();
    expect(await db.$count(users)).toBe(0);
  });
});

describe('sessions of the staff', () => {
  const ageSessions = async (userId: string, minutes: number) => {
    await db
      .update(sessions)
      .set({ createdAt: new Date(Date.now() - minutes * 60_000) })
      .where(eq(sessions.userId, userId));
  };

  test.each([
    { role: 'EMPLOYEE', hours: 13, isOpen: false },
    { role: 'EMPLOYEE', hours: 11, isOpen: true },
    { role: 'THERAPIST', hours: 13, isOpen: false },
    { role: 'USER', hours: 24 * 6, isOpen: true },
  ] as const)(
    'the session of $role after $hours hours stays open: $isOpen',
    async ({ role, hours, isOpen }) => {
      const { user, send } = await signInAs(role);
      await ageSessions(user.id, hours * 60);

      const { answer } = await send('/get-session');

      expect(answer?.user.id).toBe(isOpen ? user.id : undefined);
      expect(await db.$count(sessions)).toBe(isOpen ? 1 : 0);
    },
  );

  test('an ended session cannot manage people before it is read', async () => {
    const { user, send } = await signInAsAdmin();
    const person = await createTestUser('USER');
    await ageSessions(user.id, 13 * 60);

    const { status } = await send('/admin/remove-user', { userId: person.id });

    expect(status).toBe(401);
    expect(await findUser(person.id)).toBeDefined();
  });

  test.each([
    ['/admin/create-user', { name: 'Eve', email: EMAIL, role: 'ADMIN' }],
    ['/admin/update-user', { data: { role: 'ADMIN' } }],
    ['/admin/ban-user', {}],
    ['/admin/unban-user', {}],
    ['/admin/remove-user', {}],
  ])('%s needs a recent password', async (path, body) => {
    const { user, send } = await signInAsAdmin();
    const person = await createTestUser('USER');
    await ageSessions(user.id, 16);

    const { status, answer } = await send(path, { userId: person.id, ...body });

    expect(status).toBe(403);
    expect(answer.code).toBe('PasswordConfirmationRequiredError');
    expect(await findUser(person.id)).toMatchObject({
      role: 'USER',
      banned: false,
    });
    expect(await db.$count(users)).toBe(2);
  });
});

describe('passkeys', () => {
  type Browser = ReturnType<typeof openBrowser>;
  type Ceremony = Partial<
    Parameters<ReturnType<typeof createPasskeyDevice>['register']>[0]
  >;

  const createDevice = () => createPasskeyDevice('localhost', ORIGIN);
  type Device = ReturnType<typeof createDevice>;

  const register = async (
    send: Browser,
    device: Device,
    ceremony?: Ceremony,
  ) => {
    const { answer } = await send('/passkey/generate-register-options');
    const result = await send('/passkey/verify-registration', {
      response: device.register({ challenge: answer.challenge, ...ceremony }),
    });
    return result;
  };

  const signInWith = async (
    send: Browser,
    device: Device,
    ceremony?: Ceremony,
  ) => {
    const { answer } = await send('/passkey/generate-authenticate-options');
    const result = await send('/passkey/verify-authentication', {
      response: device.signIn({ challenge: answer.challenge, ...ceremony }),
    });
    return result;
  };

  const ageSessions = async (userId: string, minutes: number) => {
    await db
      .update(sessions)
      .set({ createdAt: new Date(Date.now() - minutes * 60_000) })
      .where(eq(sessions.userId, userId));
  };

  test('a member of the staff signs in with a passkey alone', async () => {
    const { user, send } = await signInAsAdmin();
    const device = createDevice();

    const registration = await register(send, device);
    const otherBrowser = openBrowser();
    const signIn = await signInWith(otherBrowser, device);
    const { answer: session } = await otherBrowser('/get-session');

    expect(registration.status).toBe(200);
    expect(signIn.status).toBe(200);
    expect(session.user).toMatchObject({ id: user.id, role: 'ADMIN' });
  });

  test('tells the owner about a new and a removed passkey', async () => {
    const { user, send } = await signInAsAdmin();
    mockSendEmail.mockClear();
    const device = createDevice();

    const { answer } = await register(send, device);
    const removal = await send('/passkey/delete-passkey', { id: answer.id });

    expect(removal.status).toBe(200);
    expect(
      mockSendEmail.mock.calls.map(([{ to, subject }]) => ({ to, subject })),
    ).toEqual([
      { to: user.email, subject: 'notice-passkey-added' },
      { to: user.email, subject: 'notice-passkey-removed' },
    ]);
    expect((await signInWith(openBrowser(), device)).status).toBe(401);
  });

  test('a customer cannot add one', async () => {
    const { send } = await signInAs('USER');

    expect((await send('/passkey/generate-register-options')).status).toBe(403);
    expect(await db.$count(passkeys)).toBe(0);
  });

  test('two-step sign-in comes first', async () => {
    const { send } = await signInAs('EMPLOYEE');

    const { status, answer } = await send('/passkey/generate-register-options');

    expect(status).toBe(403);
    expect(answer.code).toBe('TwoStepSetupRequiredError');
  });

  test('adding and removing one needs a recent password', async () => {
    const { user, send } = await signInAsAdmin();
    const device = createDevice();
    const { answer: options } = await send(
      '/passkey/generate-register-options',
    );
    const { answer: saved } = await register(send, createDevice());
    await ageSessions(user.id, 16);

    const answers = [
      await send('/passkey/generate-register-options'),
      await send('/passkey/verify-registration', {
        response: device.register({ challenge: options.challenge }),
      }),
      await send('/passkey/delete-passkey', { id: saved.id }),
    ];

    for (const { status, answer } of answers) {
      expect(status).toBe(403);
      expect(answer.code).toBe('PasswordConfirmationRequiredError');
    }
    expect(await db.$count(passkeys)).toBe(1);
  });

  test('needs the face, the fingerprint or the PIN, not only the device', async () => {
    const { send } = await signInAsAdmin();
    const device = createDevice();
    const untouched = await register(send, createDevice(), {
      isVerified: false,
    });
    await register(send, device);

    const signIn = await signInWith(openBrowser(), device, {
      isVerified: false,
    });

    expect(untouched.status).toBe(400);
    expect(signIn.status).toBe(400);
    expect(await db.$count(passkeys)).toBe(1);
  });

  test('a passkey used on a fake site does not open the account', async () => {
    const { send } = await signInAsAdmin();
    const device = createDevice();
    await register(send, device);

    const { status } = await signInWith(openBrowser(), device, {
      origin: 'https://breathecoherence.example.com',
    });

    expect(status).toBe(400);
  });

  test('an answer cannot be used twice', async () => {
    const { send } = await signInAsAdmin();
    const device = createDevice();
    await register(send, device);
    const thief = openBrowser();
    const { answer } = await thief('/passkey/generate-authenticate-options');
    const response = device.signIn({ challenge: answer.challenge });

    const first = await thief('/passkey/verify-authentication', { response });
    const second = await thief('/passkey/verify-authentication', { response });

    expect(first.status).toBe(200);
    expect(second.status).toBe(400);
  });

  test('a suspended person cannot use it', async () => {
    const { user, send } = await signInAsAdmin();
    const device = createDevice();
    await register(send, device);
    await db.update(users).set({ banned: true }).where(eq(users.id, user.id));
    const browser = openBrowser();

    const { status } = await signInWith(browser, device);
    const { answer } = await browser('/get-session');

    expect(status).toBe(403);
    expect(answer).toBeNull();
  });

  test('nobody removes the passkey of another person', async () => {
    const owner = await signInAsAdmin();
    const { answer: saved } = await register(owner.send, createDevice());
    const other = await signInAsAdmin();

    const { status } = await other.send('/passkey/delete-passkey', {
      id: saved.id,
    });

    expect(status).toBe(401);
    expect(await db.$count(passkeys)).toBe(1);
  });
});

describe('request limits', () => {
  const [{ maxRequests: maxSignIns }] = requestLimits['sign-in'];
  const [{ maxRequests: maxCodes }] = requestLimits['code-email'];
  const tooManyRequests = {
    status: 429,
    answer: { code: 'TooManyRequestsError' },
  };

  const guessPassword = async (
    email: string,
    attempts: number = maxSignIns,
  ) => {
    const answers = [];
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const { status } = await openBrowser()('/sign-in/email', {
        email,
        password: `wrong-password-${attempt}`,
      });
      answers.push(status);
    }
    return answers;
  };

  test('a password cannot be guessed from many browsers', async () => {
    const { user } = await signInAs('USER');

    const answers = await guessPassword(user.email);
    const correct = await openBrowser()('/sign-in/email', {
      email: user.email.toUpperCase(),
      password: PASSWORD,
    });

    expect(new Set(answers)).toEqual(new Set([401]));
    expect(correct).toMatchObject(tooManyRequests);
  });

  test('the limit does not reveal which emails have an account', async () => {
    const { user } = await signInAs('USER');

    await guessPassword(user.email);
    await guessPassword('nobody@example.com');
    const [existing] = await guessPassword(user.email, 1);
    const [unknown] = await guessPassword('nobody@example.com', 1);

    expect(existing).toBe(429);
    expect(unknown).toBe(429);
  });

  test('a stranger cannot lock out the browser of the owner', async () => {
    const { user, send } = await signInAs('USER');
    const credentials = { email: user.email, password: PASSWORD };
    await guessPassword(user.email);

    await send('/sign-out', {});
    const owner = await send('/sign-in/email', credentials);
    const stranger = await openBrowser()('/sign-in/email', credentials);

    expect(owner.status).toBe(200);
    expect(stranger).toMatchObject(tooManyRequests);
  });

  test('a known browser has a limit too, and only for its own account', async () => {
    const { user, send } = await signInAs('USER');
    const { user: victim } = await signInAs('USER');
    const guess = (email: string) =>
      send('/sign-in/email', { email, password: 'wrong-password' });

    await guessPassword(victim.email);
    expect(await guess(victim.email)).toMatchObject(tooManyRequests);

    for (let attempt = 0; attempt < maxSignIns; attempt += 1)
      expect((await guess(user.email)).status).toBe(401);
    expect(await guess(user.email)).toMatchObject(tooManyRequests);
  });

  test('a new password opens the account again', async () => {
    const { user } = await signInAs('USER');
    await guessPassword(user.email);
    const visitor = openBrowser();
    await visitor('/email-otp/request-password-reset', { email: user.email });
    const { react: otp } = getLastEmail();
    const password = 'another-password';
    await visitor('/email-otp/reset-password', {
      email: user.email,
      otp,
      password,
    });

    const { status } = await visitor('/sign-in/email', {
      email: user.email,
      password,
    });

    expect(status).toBe(200);
  });

  test('signing in starts the count again', async () => {
    const { user } = await signInAs('USER');
    const credentials = { email: user.email, password: PASSWORD };

    await guessPassword(user.email, maxSignIns - 1);
    expect((await openBrowser()('/sign-in/email', credentials)).status).toBe(
      200,
    );
    const answers = await guessPassword(user.email, maxSignIns - 1);

    expect(new Set(answers)).toEqual(new Set([401]));
  });

  test('an email receives a few codes in an hour, from any form', async () => {
    const { user } = await signInAs('USER');
    const request = (email: string) =>
      openBrowser()('/email-otp/request-password-reset', { email });

    for (let code = 0; code < maxCodes; code += 1) await request(user.email);
    mockSendEmail.mockClear();

    const answers = [
      await request(user.email),
      await openBrowser()('/email-otp/send-verification-otp', {
        email: user.email,
        type: 'email-verification',
      }),
      await openBrowser()('/sign-up/email', {
        ...registration,
        email: user.email,
      }),
    ];

    for (const answer of answers) expect(answer).toMatchObject(tooManyRequests);
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  test('signing in without confirming the email counts its codes', async () => {
    await openBrowser()('/sign-up/email', registration);
    for (let code = 1; code < maxCodes; code += 1)
      expect((await openBrowser()('/sign-in/email', signIn)).answer.code).toBe(
        'EMAIL_NOT_VERIFIED',
      );
    mockSendEmail.mockClear();

    const { answer } = await openBrowser()('/sign-in/email', signIn);

    expect(answer.code).toBe('TooManyRequestsError');
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  test('changing the email cannot fill the inbox of somebody else', async () => {
    const { send } = await signInAs('USER');
    const requestChange = () =>
      send('/email-otp/request-email-change', { newEmail: EMAIL, otp: '0' });

    for (let code = 0; code < maxCodes; code += 1)
      expect((await requestChange()).status).toBe(400);

    expect(await requestChange()).toMatchObject(tooManyRequests);
  });

  test('the counters do not keep the email', async () => {
    await openBrowser()('/sign-up/email', registration);

    const counters = await db.select().from(requestCounts);

    expect(counters).not.toHaveLength(0);
    expect(JSON.stringify(counters)).not.toContain(EMAIL);
  });
});

describe('open endpoints', () => {
  test('only the ones that the app uses answer', async () => {
    const paths = new Set(
      Object.values(auth.api).flatMap((endpoint) => {
        const { path }: { path?: string } = endpoint;
        return path ?? [];
      }),
    );

    expect(
      [...paths].filter((path) => !UNUSED_AUTH_PATHS.includes(path)).toSorted(),
    ).toEqual([
      '/admin/ban-user',
      '/admin/create-user',
      '/admin/remove-user',
      '/admin/unban-user',
      '/admin/update-user',
      '/callback/:id',
      '/change-password',
      '/email-otp/change-email',
      '/email-otp/request-email-change',
      '/email-otp/request-password-reset',
      '/email-otp/reset-password',
      '/email-otp/send-verification-otp',
      '/email-otp/verify-email',
      '/error',
      '/get-session',
      '/ok',
      '/open-api/generate-schema',
      '/passkey/delete-passkey',
      '/passkey/generate-authenticate-options',
      '/passkey/generate-register-options',
      '/passkey/verify-authentication',
      '/passkey/verify-registration',
      '/reference',
      '/reset-password/:token',
      '/sign-in/email',
      '/sign-out',
      '/sign-up/email',
      '/two-factor/disable',
      '/two-factor/enable',
      '/two-factor/generate-backup-codes',
      '/two-factor/verify-backup-code',
      '/two-factor/verify-totp',
      '/update-user',
    ]);
    expect(UNUSED_AUTH_PATHS.filter((path) => !paths.has(path))).toEqual([]);
  });

  test.each(UNUSED_AUTH_PATHS)('%s is closed', async (path) => {
    expect(await getStatus(auth, path)).toBe(404);
    expect(await getStatus(auth, path, 'POST')).toBe(404);
  });

  test.each([
    '/sign-in/email-otp/',
    '/sign-in//email-otp',
    '/sign-in/email%2Dotp',
    '/sign-in/EMAIL-OTP',
  ])('%s does not open it with another spelling', async (path) => {
    expect(await getStatus(auth, path, 'POST')).toBe(404);
  });
});

describe('API reference', () => {
  test('is hidden only in production', async () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    vi.resetModules();
    const { auth: productionAuth } = await import('@/auth');
    vi.unstubAllEnvs();

    expect(await getStatus(auth, '/reference')).toBe(200);
    expect(await getStatus(productionAuth, '/reference')).toBe(404);
    expect(await getStatus(productionAuth, '/open-api/generate-schema')).toBe(
      404,
    );
  });
});

describe('trusted sites', () => {
  const REAL_SITE = 'https://www.breathecoherence.com';
  const STAGING = 'https://breathecoherence-stg.vercel.app';

  const signInFrom = async (
    environment: string,
    site: string,
    page: string,
  ) => {
    vi.stubEnv('VERCEL_ENV', environment);
    vi.resetModules();
    const { auth: environmentAuth } = await import('@/auth');
    vi.unstubAllEnvs();
    const context = await environmentAuth.$context;
    context.skipOriginCheck = false;

    const { status } = await environmentAuth.handler(
      new Request(`${site}/api/auth/sign-in/email`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: page,
          cookie: 'visited=yes',
        },
        body: JSON.stringify(signIn),
      }),
    );
    return status;
  };

  test.each([
    ['production', REAL_SITE, STAGING],
    ['production', REAL_SITE, ORIGIN],
    ['preview', STAGING, ORIGIN],
    ['development', ORIGIN, STAGING],
  ])('%s at %s refuses a page of %s', async (environment, site, otherSite) => {
    expect(await signInFrom(environment, site, site)).toBe(401);
    expect(await signInFrom(environment, site, otherSite)).toBe(403);
  });
});

describe('email change', () => {
  test('replaces a registration that nobody confirmed', async () => {
    await openBrowser()('/sign-up/email', registration);
    const { user, send } = await signInAs('USER');
    await send('/email-otp/send-verification-otp', {
      email: user.email,
      type: 'email-verification',
    });
    const currentEmail = getLastEmail();

    await send('/email-otp/request-email-change', {
      newEmail: EMAIL,
      otp: currentEmail.react,
    });
    const { react: otp } = getLastEmail();
    const { status } = await send('/email-otp/change-email', {
      newEmail: EMAIL,
      otp,
    });

    expect(currentEmail).toMatchObject({
      to: user.email,
      subject: 'current-email',
    });
    expect(status).toBe(200);
    expect(await findUser(user.id)).toMatchObject({ email: EMAIL });
    expect(await db.$count(users)).toBe(1);
  });

  test.each([
    { attempt: 'without a code', otp: undefined },
    { attempt: 'with a wrong code', otp: '000000' },
  ])(
    'an open session $attempt cannot move the account to another email',
    async ({ otp }) => {
      const { user, send } = await signInAs('USER');
      await send('/email-otp/send-verification-otp', {
        email: user.email,
        type: 'email-verification',
      });
      mockSendEmail.mockClear();

      const { status } = await send('/email-otp/request-email-change', {
        newEmail: EMAIL,
        otp,
      });

      expect(status).toBe(400);
      expect(mockSendEmail).not.toHaveBeenCalled();
      expect(await findUser(user.id)).toMatchObject({ email: user.email });
    },
  );

  test('a visitor cannot delete a registration of somebody else', async () => {
    await openBrowser()('/sign-up/email', registration);

    const { status } = await openBrowser()('/email-otp/request-email-change', {
      newEmail: EMAIL,
    });

    expect(status).toBe(401);
    expect(await db.$count(users)).toBe(1);
  });
});
