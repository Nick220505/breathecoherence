import { memoryAdapter } from 'better-auth/adapters/memory';
import { createTranslator, type Locale } from 'next-intl';
import { render } from 'react-email';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { Account, Session, User } from '@/features/auth/schema';
import type { UserRole } from '@/features/auth/types';
import { getRoleChangeResult } from '@/features/users/role-changes';
import type { RoleChange, RoleChangeResult } from '@/features/users/types';
import { sendEmail } from '@/lib/email';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import { GET, POST } from './route';

type Database = {
  user: User[];
  session: Session[];
  account: Account[];
  verification: { id: string; identifier: string }[];
  rateLimit: { id: string }[];
  twoFactor: { id: string }[];
};

interface RequestOptions {
  cookie?: string;
  locale?: Locale;
}

interface TranslationOptions {
  locale: Locale;
  namespace:
    | 'AccountExistsEmail'
    | 'EmailChangedEmail'
    | 'EmailLayout'
    | 'InvitationEmail'
    | 'SecurityNoticeEmail'
    | 'VerificationEmail';
}

const { database, mockAfter, mockUserRepository } = vi.hoisted(() => {
  const emptyDatabase: Database = {
    user: [],
    session: [],
    account: [],
    verification: [],
    rateLimit: [],
    twoFactor: [],
  };
  return {
    database: emptyDatabase,
    mockAfter: vi.fn(),
    mockUserRepository: {
      hasUpcomingAppointments: vi.fn<() => Promise<boolean>>(),
      hasOrders: vi.fn<(userId: string) => Promise<boolean>>(),
      hasAppointments: vi.fn<(userId: string) => Promise<boolean>>(),
      hasReviewedReturns: vi.fn<(userId: string) => Promise<boolean>>(),
      findByEmail: vi.fn<(email: string) => Promise<User | undefined>>(),
      findById: vi.fn<(id: string) => Promise<User | undefined>>(),
      changeRole: vi.fn<(change: RoleChange) => Promise<RoleChangeResult>>(),
      updateLocale: vi.fn<() => Promise<void>>(),
      deleteUnconfirmed: vi.fn<(id: string) => Promise<void>>(),
    },
  };
});

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ after: mockAfter }));
vi.mock('next-intl/server', () => ({
  getTranslations: ({ locale, namespace }: TranslationOptions) =>
    Promise.resolve(
      createTranslator({ locale, messages: { en, es }[locale], namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({
  getPathname: ({ href, locale }: { href: string; locale: Locale }) =>
    `/${locale}${href}`,
}));
vi.mock('better-auth/adapters/drizzle', () => ({
  drizzleAdapter: () => memoryAdapter(database),
}));
vi.mock('@/lib/drizzle', () => ({ db: {} }));
vi.mock('@/features/activity/service', () => ({
  activityService: { record: vi.fn() },
}));
vi.mock('@/features/auth/leaked-passwords', () => ({
  isLeakedPassword: () => Promise.resolve(false),
}));
vi.mock('@/features/bot-check/service', () => ({
  botCheckService: { rejectBots: vi.fn() },
}));
vi.mock('@/features/request-limits/service', () => ({
  requestLimitService: { enforce: vi.fn(), reset: vi.fn() },
}));
vi.mock('@/lib/email', () => ({ sendEmail: vi.fn() }));
vi.mock('@/features/users/repository', () => ({
  userRepository: mockUserRepository,
}));

const origin = 'http://localhost:3000';
const password = 'correct-password';

const post = (
  path: string,
  body: object,
  { cookie = '', locale = 'es' }: RequestOptions = {},
) =>
  POST(
    new Request(`${origin}/api/auth${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin,
        cookie,
        'x-locale': locale,
      },
      body: JSON.stringify(body),
    }),
  );

const getErrorCode = async (response: Response) => {
  const { code }: { code?: string } = await response.json();
  return code;
};

const getUser = (email: string) => {
  const user = database.user.find((candidate) => candidate.email === email);
  if (!user) throw new Error(`Missing user ${email}`);
  return user;
};

const getCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');

const getPendingCookie = (response: Response) =>
  response.headers
    .getSetCookie()
    .find((value) => value.includes('pending_registration='));

const signUp = (email: string, name = 'Ana', signUpPassword = password) =>
  post('/sign-up/email', { name, email, password: signUpPassword });

const signIn = async (email: string, signInPassword = password) => {
  const response = await post('/sign-in/email', {
    email,
    password: signInPassword,
  });
  return { response, cookie: getCookie(response) };
};

const createConfirmedUser = async (email: string, role: UserRole = 'USER') => {
  await signUp(email);
  const user = getUser(email);
  user.emailVerified = true;
  user.role = role;
  vi.mocked(sendEmail).mockClear();
  return user;
};

const signInAs = async (role: UserRole) => {
  const email = `${role.toLowerCase()}@example.com`;
  const user = await createConfirmedUser(email, role);
  const { cookie } = await signIn(email);
  user.twoFactorEnabled = role === 'ADMIN';
  return { user, cookie };
};

const getLastEmailHtml = () => {
  const [email] = vi.mocked(sendEmail).mock.lastCall ?? [];
  if (!email) throw new Error('No email was sent');
  return render(email.react);
};

const getLastCode = async () => {
  const html = await getLastEmailHtml();
  return html.match(/>(\d{6})</)?.[1] ?? '';
};

const requestCurrentEmailCode = async (email: string, cookie: string) => {
  await post(
    '/email-otp/send-verification-otp',
    { email, type: 'email-verification' },
    { cookie },
  );
  await mockAfter.mock.lastCall?.[0]();
  mockAfter.mockClear();
  return getLastCode();
};

const confirm = async (email: string, cookie = '') => {
  const otp = await getLastCode();
  return post('/email-otp/verify-email', { email, otp }, { cookie });
};

describe('Auth API Route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const rows of Object.values(database)) rows.length = 0;

    vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1' });
    mockUserRepository.hasUpcomingAppointments.mockResolvedValue(false);
    mockUserRepository.hasOrders.mockResolvedValue(false);
    mockUserRepository.hasAppointments.mockResolvedValue(false);
    mockUserRepository.hasReviewedReturns.mockResolvedValue(false);
    mockUserRepository.changeRole.mockImplementation(
      async ({ userId, role, adminId }) => {
        const user = database.user.find(({ id }) => id === userId);
        const result = getRoleChangeResult({
          adminRole: database.user.find(({ id }) => id === adminId)?.role,
          currentRole: user?.role ?? role,
          newRole: role,
          isOwnRole: userId === adminId,
          hasUpcomingAppointments:
            await mockUserRepository.hasUpcomingAppointments(),
        });
        if (user && result === 'accepted') user.role = role;
        return result;
      },
    );
    mockUserRepository.findByEmail.mockImplementation(async (email) =>
      database.user.find((user) => user.email === email),
    );
    mockUserRepository.deleteUnconfirmed.mockImplementation(async (id) => {
      const index = database.user.findIndex((user) => user.id === id);
      database.user.splice(index, 1);
      database.account = database.account.filter(({ userId }) => userId !== id);
    });
  });

  describe('sign-up', () => {
    test('starts again with the new name, password and code when the account was never confirmed', async () => {
      await signUp('ana@example.com', 'Someone else', 'first-password');
      const firstCode = await getLastCode();
      const secondSignUp = await signUp(
        'Ana@Example.com',
        'Ana',
        'second-password',
      );
      const secondCode = await getLastCode();

      expect(sendEmail).toHaveBeenCalledTimes(2);
      expect(database.user.map(({ name }) => name)).toEqual(['Ana']);

      const rejected = await post('/email-otp/verify-email', {
        email: 'ana@example.com',
        otp: firstCode,
      });
      expect(await getErrorCode(rejected)).toBe('INVALID_OTP');

      const confirmed = await post(
        '/email-otp/verify-email',
        { email: 'ana@example.com', otp: secondCode },
        { cookie: getCookie(secondSignUp) },
      );
      expect(confirmed.status).toBe(200);

      const withFirstPassword = await signIn(
        'ana@example.com',
        'first-password',
      );
      const withSecondPassword = await signIn(
        'ana@example.com',
        'second-password',
      );
      expect(withFirstPassword.response.status).toBe(401);
      expect(withSecondPassword.response.status).toBe(200);
    });

    test('drops the password of someone else who registered the same email later', async () => {
      const ownerSignUp = await signUp('ana@example.com');
      await signUp('ana@example.com', 'Ana', 'attacker-password');

      const confirmed = await confirm(
        'ana@example.com',
        getCookie(ownerSignUp),
      );

      expect(confirmed.status).toBe(200);
      expect(getCookie(confirmed)).toContain('session_token=');
      const attacker = await signIn('ana@example.com', 'attacker-password');
      expect(attacker.response.status).toBe(401);

      await post('/email-otp/request-password-reset', {
        email: 'ana@example.com',
      });
      await mockAfter.mock.lastCall?.[0]();
      const reset = await post('/email-otp/reset-password', {
        email: 'ana@example.com',
        otp: await getLastCode(),
        password: 'owner-password',
      });
      expect(reset.status).toBe(200);
      const owner = await signIn('ana@example.com', 'owner-password');
      expect(owner.response.status).toBe(200);
    });

    test('drops the password when the browser never proved it or its proof was changed', async () => {
      const response = await signUp('ana@example.com');
      const changedCookie = getCookie(response).replace(
        getUser('ana@example.com').id,
        'someone-else',
      );

      expect((await confirm('ana@example.com', changedCookie)).status).toBe(
        200,
      );
      expect((await signIn('ana@example.com')).response.status).toBe(401);
    });

    test('keeps the password of a pending account after a wrong code', async () => {
      const cookie = getCookie(await signUp('ana@example.com'));
      const code = await getLastCode();
      const rejected = await post('/email-otp/verify-email', {
        email: 'ana@example.com',
        otp: code === '000000' ? '111111' : '000000',
      });

      expect(rejected.status).toBe(400);
      expect((await confirm('ana@example.com', cookie)).status).toBe(200);
      expect((await signIn('ana@example.com')).response.status).toBe(200);
    });

    test('keeps the password when the account is confirmed with a newer code', async () => {
      const cookie = getCookie(await signUp('ana@example.com'));
      await post(
        '/email-otp/send-verification-otp',
        { email: 'ana@example.com', type: 'email-verification' },
        { cookie },
      );

      expect((await confirm('ana@example.com', cookie)).status).toBe(200);
      expect((await signIn('ana@example.com')).response.status).toBe(200);
    });

    test('keeps the password when the person signs in and confirms in another browser', async () => {
      await signUp('ana@example.com');
      const { response, cookie } = await signIn('ana@example.com');

      expect(await getErrorCode(response)).toBe('EMAIL_NOT_VERIFIED');
      expect((await confirm('ana@example.com', cookie)).status).toBe(200);
      expect((await signIn('ana@example.com')).response.status).toBe(200);
    });

    test('does not trust a browser whose account was replaced while it was signing in', async () => {
      await signUp('ana@example.com');
      vi.mocked(sendEmail).mockImplementationOnce(async () => {
        await signUp('ana@example.com', 'Ana', 'attacker-password');
        return { id: 'email-2' };
      });

      const { response } = await signIn('ana@example.com');

      expect(await getErrorCode(response)).toBe('EMAIL_NOT_VERIFIED');
      expect(getPendingCookie(response)).toBeUndefined();
    });

    test('does not give a proof to someone with a wrong password', async () => {
      await signUp('ana@example.com');
      const { response } = await signIn('ana@example.com', 'wrong-password');

      expect(response.status).toBe(401);
      expect(getPendingCookie(response)).toBeUndefined();
    });

    test('keeps an unconfirmed account when the new registration is not valid', async () => {
      await signUp('ana@example.com');
      const response = await signUp('ana@example.com', 'Ana', 'short');

      expect(await getErrorCode(response)).toBe('PASSWORD_TOO_SHORT');
      expect(mockUserRepository.deleteUnconfirmed).not.toHaveBeenCalled();
      expect(database.user).toHaveLength(1);
    });

    test('tells the owner of a confirmed account how to sign in without revealing it in the response', async () => {
      const user = await createConfirmedUser('ana@example.com');
      const existing = await signUp(
        'ana@example.com',
        'Other',
        'other-password',
      );
      const html = await getLastEmailHtml();
      const fresh = await signUp('new@example.com', 'Other', 'other-password');

      expect(existing.status).toBe(fresh.status);
      expect([...existing.headers.keys()]).toEqual([...fresh.headers.keys()]);
      const [existingCookie, freshCookie] = [existing, fresh].map((response) =>
        getPendingCookie(response)?.replace(/=[^;]+/, ''),
      );
      expect(existingCookie).toContain('HttpOnly');
      expect(existingCookie).toBe(freshCookie);
      const [existingValue, freshValue] = [existing, fresh].map((response) =>
        decodeURIComponent(getCookie(response)),
      );
      expect(existingValue).toHaveLength(freshValue.length);
      expect(await existing.json()).toMatchObject({
        token: null,
        user: { name: 'Other', email: 'ana@example.com', emailVerified: false },
      });
      expect(await fresh.json()).toMatchObject({
        token: null,
        user: { name: 'Other', email: 'new@example.com', emailVerified: false },
      });
      expect(html).toContain('Ya tienes una cuenta');
      expect(html).toContain(`${origin}/es/login`);
      expect(html).toContain(`${origin}/es/forgot-password`);
      expect(getUser('ana@example.com')).toMatchObject({
        id: user.id,
        name: 'Ana',
      });
      expect((await signIn('ana@example.com')).response.status).toBe(200);
    });

    test.each([
      ['new', false],
      ['existing', true],
    ])(
      'reports that the email could not be sent for a %s account and lets the person try again',
      async (_account, isExisting) => {
        if (isExisting) await createConfirmedUser('ana@example.com');
        vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'));

        const failed = await signUp('ana@example.com');
        expect(failed.ok).toBe(false);
        expect(await getErrorCode(failed)).toBe('EmailNotSentError');
        expect(getPendingCookie(failed)).toBeDefined();

        const retried = await signUp('ana@example.com');
        expect(retried.status).toBe(200);
        expect(sendEmail).toHaveBeenCalledTimes(2);
      },
    );

    test('rejects a blank name and trims the accepted one', async () => {
      const response = await signUp('ana@example.com', '   ');
      expect(response.status).toBe(400);
      expect(database.user).toHaveLength(0);

      await signUp('ana@example.com', '  Ana  ');
      expect(getUser('ana@example.com').name).toBe('Ana');
    });
  });

  describe('codes', () => {
    test('reports a failed new verification code', async () => {
      await signUp('ana@example.com');
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'));

      const response = await post('/email-otp/send-verification-otp', {
        email: 'ana@example.com',
        type: 'email-verification',
      });

      expect(response.ok).toBe(false);
      expect(await getErrorCode(response)).toBe('EmailNotSentError');
    });

    test('answers the same for a confirmed account and for an unknown email', async () => {
      await createConfirmedUser('ana@example.com');
      vi.mocked(sendEmail).mockRejectedValue(new Error('Resend is down'));

      const requestCode = (email: string) =>
        post('/email-otp/send-verification-otp', {
          email,
          type: 'email-verification',
        });
      const confirmed = await requestCode('ana@example.com');
      const unknown = await requestCode('unknown@example.com');

      expect(confirmed.status).toBe(200);
      expect(await confirmed.json()).toEqual(await unknown.json());
      expect(sendEmail).not.toHaveBeenCalled();
      expect(mockAfter).toHaveBeenCalledTimes(1);
    });

    test('reports a failed code when an unconfirmed person signs in', async () => {
      await signUp('ana@example.com');
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'));

      const { response } = await signIn('ana@example.com');

      expect(await getErrorCode(response)).toBe('EmailNotSentError');
    });

    test('sends password reset codes after the response so that it never depends on the account', async () => {
      await createConfirmedUser('ana@example.com');

      const response = await post('/email-otp/request-password-reset', {
        email: 'ana@example.com',
      });

      expect(response.status).toBe(200);
      expect(sendEmail).not.toHaveBeenCalled();
      expect(mockAfter).toHaveBeenCalledTimes(1);
      await mockAfter.mock.calls[0][0]();
      expect(sendEmail).toHaveBeenCalledTimes(1);
    });
  });

  describe('session', () => {
    test('reads the current role on every request', async () => {
      const { user, cookie } = await signInAs('EMPLOYEE');
      const getSessionRole = async () => {
        const response = await GET(
          new Request(`${origin}/api/auth/get-session`, {
            headers: { cookie },
          }),
        );
        const session: { user: { role: UserRole } } | null =
          await response.json();
        return session?.user.role;
      };

      expect(await getSessionRole()).toBe('EMPLOYEE');
      getUser(user.email).role = 'USER';
      expect(await getSessionRole()).toBe('USER');
      database.session.length = 0;
      expect(await getSessionRole()).toBeUndefined();
    });
  });

  describe('profile', () => {
    test('rejects a blank name and trims the accepted one', async () => {
      const { user, cookie } = await signInAs('USER');

      const blank = await post('/update-user', { name: ' ' }, { cookie });
      expect(blank.status).toBe(400);

      await post('/update-user', { name: '  Ana María ' }, { cookie });
      expect(getUser(user.email).name).toBe('Ana María');
    });

    test('changes the email to an address with an abandoned registration', async () => {
      await signUp('wanted@example.com', 'Abandoned');
      const { user, cookie } = await signInAs('USER');
      const currentEmailCode = await requestCurrentEmailCode(
        user.email,
        cookie,
      );

      await post(
        '/email-otp/request-email-change',
        { newEmail: 'Wanted@example.com', otp: currentEmailCode },
        { cookie },
      );
      await mockAfter.mock.lastCall?.[0]();
      const changed = await post(
        '/email-otp/change-email',
        { newEmail: 'wanted@example.com', otp: await getLastCode() },
        { cookie },
      );

      expect(changed.status).toBe(200);
      expect(getUser('wanted@example.com').id).toBe(user.id);
      const { response } = await signIn('wanted@example.com');
      expect(response.status).toBe(200);
    });

    test('keeps a confirmed account whose address someone else wants', async () => {
      const owner = await createConfirmedUser('wanted@example.com');
      const { user, cookie } = await signInAs('USER');
      const otp = await requestCurrentEmailCode(user.email, cookie);

      const response = await post(
        '/email-otp/request-email-change',
        { newEmail: owner.email, otp },
        { cookie },
      );

      expect(response.status).toBe(200);
      expect(mockAfter).not.toHaveBeenCalled();
      expect(getUser(owner.email).id).toBe(owner.id);
    });

    test('keeps an abandoned registration when nobody is signed in', async () => {
      await signUp('wanted@example.com');

      const response = await post('/email-otp/request-email-change', {
        newEmail: 'wanted@example.com',
      });

      expect(response.status).toBe(401);
      expect(mockUserRepository.deleteUnconfirmed).not.toHaveBeenCalled();
    });
  });

  describe('user management', () => {
    test('does not let administrators remove their own role', async () => {
      const { user, cookie } = await signInAs('ADMIN');

      const response = await post(
        '/admin/update-user',
        { userId: user.id, data: { role: 'EMPLOYEE' } },
        { cookie },
      );

      expect(response.status).toBe(409);
      expect(await getErrorCode(response)).toBe('OwnAdminRoleError');
      expect(getUser(user.email).role).toBe('ADMIN');
    });

    test.each([
      ['/admin/remove-user', 'YOU_CANNOT_REMOVE_YOURSELF'],
      ['/admin/ban-user', 'YOU_CANNOT_BAN_YOURSELF'],
    ])('%s does not accept your own account', async (path, code) => {
      const { user, cookie } = await signInAs('ADMIN');

      const response = await post(path, { userId: user.id }, { cookie });

      expect(await getErrorCode(response)).toBe(code);
      expect(getUser(user.email)).toMatchObject({ role: 'ADMIN' });
      expect(getUser(user.email).banned).not.toBe(true);
    });

    test('lets administrators edit their own name and take the role from another one', async () => {
      const { user, cookie } = await signInAs('ADMIN');
      const otherAdmin = await createConfirmedUser('b@example.com', 'ADMIN');

      await post(
        '/admin/update-user',
        { userId: user.id, data: { name: ' Admin ', role: 'ADMIN' } },
        { cookie },
      );
      const response = await post(
        '/admin/update-user',
        { userId: otherAdmin.id, data: { role: 'USER' } },
        { cookie },
      );

      expect(response.status).toBe(200);
      expect(getUser(user.email)).toMatchObject({
        name: 'Admin',
        role: 'ADMIN',
      });
      expect(getUser(otherAdmin.email).role).toBe('USER');
    });

    test('refuses the change of someone who stopped being an administrator meanwhile', async () => {
      const { user, cookie } = await signInAs('ADMIN');
      const otherAdmin = await createConfirmedUser('b@example.com', 'ADMIN');
      const changeRole = mockUserRepository.changeRole.getMockImplementation();
      mockUserRepository.changeRole.mockImplementationOnce(async (input) => {
        getUser(user.email).role = 'USER';
        return changeRole?.(input) ?? 'accepted';
      });

      const response = await post(
        '/admin/update-user',
        { userId: otherAdmin.id, data: { role: 'EMPLOYEE' } },
        { cookie },
      );

      expect(response.status).toBe(409);
      expect(await getErrorCode(response)).toBe('AdminRoleRequiredError');
      expect(getUser(otherAdmin.email).role).toBe('ADMIN');
    });

    test('leaves the role to the locked change', async () => {
      const { cookie } = await signInAs('ADMIN');
      const employee = await createConfirmedUser('e@example.com', 'EMPLOYEE');
      mockUserRepository.changeRole.mockResolvedValueOnce('accepted');

      const response = await post(
        '/admin/update-user',
        { userId: employee.id, data: { name: 'Eva', role: 'USER' } },
        { cookie },
      );

      expect(response.status).toBe(200);
      expect(getUser(employee.email)).toMatchObject({
        name: 'Eva',
        role: 'EMPLOYEE',
      });
    });

    test.each<[UserRole, UserRole]>([
      ['THERAPIST', 'USER'],
      ['USER', 'EMPLOYEE'],
      ['USER', 'THERAPIST'],
    ])(
      'a %s with upcoming appointments does not become %s',
      async (role, newRole) => {
        const { cookie } = await signInAs('ADMIN');
        const person = await createConfirmedUser('p@example.com', role);
        mockUserRepository.hasUpcomingAppointments.mockResolvedValue(true);

        const response = await post(
          '/admin/update-user',
          { userId: person.id, data: { role: newRole } },
          { cookie },
        );

        expect(await getErrorCode(response)).toBe(
          'UserHasUpcomingAppointmentsError',
        );
        expect(getUser(person.email).role).toBe(role);
      },
    );

    test('rejects more than one role for a person', async () => {
      const { user, cookie } = await signInAs('ADMIN');

      const response = await post(
        '/admin/update-user',
        { userId: user.id, data: { role: ['ADMIN', 'USER'] } },
        { cookie },
      );

      expect(response.status).toBe(400);
      expect(getUser(user.email).role).toBe('ADMIN');
    });

    test('keeps the password and the sessions of a person who cannot be deleted', async () => {
      const { cookie } = await signInAs('ADMIN');
      const employee = await createConfirmedUser('e@example.com', 'EMPLOYEE');
      await signIn(employee.email);
      mockUserRepository.hasReviewedReturns.mockResolvedValue(true);

      const response = await post(
        '/admin/remove-user',
        { userId: employee.id },
        { cookie },
      );

      expect(response.status).toBe(409);
      expect(await getErrorCode(response)).toBe('UserHasReviewedReturnsError');
      expect(
        database.session.some(({ userId }) => userId === employee.id),
      ).toBe(true);
      expect((await signIn(employee.email)).response.status).toBe(200);
    });

    test('deletes a person without history', async () => {
      const { cookie } = await signInAs('ADMIN');
      const customer = await createConfirmedUser('c@example.com');

      const response = await post(
        '/admin/remove-user',
        { userId: customer.id },
        { cookie },
      );

      expect(response.status).toBe(200);
      expect(database.user).not.toContainEqual(
        expect.objectContaining({ id: customer.id }),
      );
    });

    const newUser = {
      name: ' Luis ',
      email: 'luis@example.com',
      role: 'EMPLOYEE',
    };

    test('invites a new user to create their own password', async () => {
      const { cookie } = await signInAs('ADMIN');

      const created = await post('/admin/create-user', newUser, { cookie });

      expect(created.status).toBe(200);
      const { id, name, role } = getUser('luis@example.com');
      expect({ name, role }).toEqual({ name: 'Luis', role: 'EMPLOYEE' });
      expect(database.account.some(({ userId }) => userId === id)).toBe(false);
      expect(sendEmail).toHaveBeenLastCalledWith(
        expect.objectContaining({ to: 'luis@example.com' }),
      );
      const html = await getLastEmailHtml();
      expect(html).toContain('Te damos la bienvenida, Luis');
      expect(html).toContain(`href="${origin}/es/forgot-password"`);
    });

    test('checks the name and refuses a password chosen by the administrator', async () => {
      const { cookie } = await signInAs('ADMIN');
      vi.mocked(sendEmail).mockClear();

      const withPassword = await post(
        '/admin/create-user',
        { ...newUser, password },
        { cookie },
      );
      const blankName = await post(
        '/admin/create-user',
        { ...newUser, name: ' ' },
        { cookie },
      );

      expect(withPassword.status).toBe(400);
      expect(blankName.status).toBe(400);
      expect(sendEmail).not.toHaveBeenCalled();
    });

    test('keeps the new user and says so when the invitation cannot be sent', async () => {
      const { cookie } = await signInAs('ADMIN');
      vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'));

      const response = await post('/admin/create-user', newUser, { cookie });

      expect(response.status).toBe(503);
      expect(await getErrorCode(response)).toBe('EmailNotSentError');
      expect(getUser('luis@example.com').role).toBe('EMPLOYEE');
    });

    test('does not reveal anything about other people to someone who is not an administrator', async () => {
      const { user, cookie } = await signInAs('EMPLOYEE');
      mockUserRepository.hasOrders.mockResolvedValue(true);

      const response = await post(
        '/admin/remove-user',
        { userId: user.id },
        { cookie },
      );

      expect(response.status).toBe(403);
      expect(mockUserRepository.hasOrders).not.toHaveBeenCalled();
    });
  });
});
