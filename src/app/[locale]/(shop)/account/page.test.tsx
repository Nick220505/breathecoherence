import { cleanup, render, screen } from '@testing-library/react';
import { createTranslator } from 'next-intl';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { appointmentService } from '@/features/appointments/service';
import type { CustomerAppointment } from '@/features/appointments/types';
import type { SavedPasskey } from '@/features/auth/types';
import en from '@/messages/en.json';

import AccountPage, { generateMetadata } from './page';

const { mockGetSession, mockGetPasskeys, mockRedirect } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockGetPasskeys: vi.fn(),
  mockRedirect: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
  getLocale: () => Promise.resolve('en'),
  getTranslations: (namespace: 'AccountPage') =>
    Promise.resolve(
      createTranslator({ locale: 'en', messages: en, namespace }),
    ),
}));
vi.mock('@/i18n/navigation', () => ({ redirect: mockRedirect }));
vi.mock('@/features/auth/service', () => ({
  authService: { getSession: mockGetSession, getPasskeys: mockGetPasskeys },
}));
vi.mock('@/features/appointments/service', () => ({
  appointmentService: { getUpcomingForCustomer: vi.fn() },
}));
vi.mock('./components/account-form', () => ({
  AccountForm: ({ name }: { name: string }) => <p>form of {name}</p>,
}));
vi.mock('./components/change-email-section', () => ({
  ChangeEmailSection: ({ email }: { email: string }) => <p>{email}</p>,
}));
vi.mock('./components/change-password-form', () => ({
  ChangePasswordForm: () => null,
}));
vi.mock('./components/customer-appointments', () => ({
  CustomerAppointments: ({
    appointments,
  }: {
    appointments: CustomerAppointment[];
  }) => appointments.map(({ therapistName }) => therapistName).join(),
}));
vi.mock('./components/delete-account', () => ({
  DeleteAccount: () => <p>delete the account</p>,
}));
vi.mock('./components/passkeys', () => ({
  Passkeys: ({ passkeys }: { passkeys: SavedPasskey[] }) => (
    <p>{passkeys.length} passkeys</p>
  ),
}));
vi.mock('./components/two-step-sign-in', () => ({
  TwoStepSignIn: ({
    isEnabled,
    isRequired,
  }: {
    isEnabled: boolean;
    isRequired: boolean;
  }) => (
    <p>
      second step {isEnabled ? 'on' : 'off'}
      {isRequired && ' and required'}
    </p>
  ),
}));

const signInAs = (role: string, session = {}, user = {}) =>
  mockGetSession.mockResolvedValue({
    user: {
      id: 'user-1',
      name: 'Camila',
      email: 'camila@example.com',
      role,
      ...user,
    },
    isTwoStepSetupPending: false,
    ...session,
  });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('AccountPage', () => {
  test('shows a customer their details and their next appointments', async () => {
    signInAs('USER');
    vi.mocked(appointmentService.getUpcomingForCustomer).mockResolvedValue([
      {
        id: 'appointment-1',
        therapistId: 'therapist-1',
        therapistName: 'Alex Therapist',
        appointmentDate: '2027-01-05',
        hour: 9,
        status: 'BOOKED',
      },
    ]);

    render(await AccountPage());

    expect(
      screen.getByRole('heading', { level: 1, name: 'My account' }),
    ).toBeVisible();
    expect(screen.getByText('Welcome back, Camila')).toBeVisible();
    expect(screen.getByText('form of Camila')).toBeVisible();
    expect(screen.getByText('camila@example.com')).toBeVisible();
    expect(screen.getByText('Alex Therapist')).toBeVisible();
    expect(appointmentService.getUpcomingForCustomer).toHaveBeenCalledWith(
      'user-1',
    );
    expect(screen.queryByText(/second step/)).not.toBeInTheDocument();
    expect(screen.getByText('delete the account')).toBeVisible();
  });

  test.each([
    { twoFactorEnabled: true, text: 'second step on' },
    { twoFactorEnabled: false, text: 'second step off' },
    { twoFactorEnabled: null, text: 'second step off' },
  ])(
    'offers the staff the second step instead of appointments: $text',
    async ({ twoFactorEnabled, text }) => {
      signInAs('EMPLOYEE', {}, { twoFactorEnabled });
      mockGetPasskeys.mockResolvedValue([]);

      render(await AccountPage());

      expect(screen.getByText(text)).toBeVisible();
      expect(screen.queryByText('delete the account')).toBeNull();
      expect(appointmentService.getUpcomingForCustomer).not.toHaveBeenCalled();
    },
  );

  test('lists the passkeys of the staff', async () => {
    signInAs('EMPLOYEE', {}, { twoFactorEnabled: true });
    mockGetPasskeys.mockResolvedValue([{ id: 'one' }, { id: 'two' }]);

    render(await AccountPage());

    expect(screen.getByText('2 passkeys')).toBeVisible();
  });

  test('asks for the second step to a person who still has to set it up', async () => {
    signInAs('ADMIN', { isTwoStepSetupPending: true });

    render(await AccountPage());

    expect(screen.getByText('second step off and required')).toBeVisible();
    expect(screen.queryByText(/passkeys/)).not.toBeInTheDocument();
  });

  test('sends a visitor to sign in', async () => {
    mockGetSession.mockResolvedValue(null);

    render(await AccountPage());

    expect(mockRedirect).toHaveBeenCalledWith({ href: '/login', locale: 'en' });
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  test('describes the page to the browser', async () => {
    expect(await generateMetadata()).toEqual({
      title: 'My account',
      description: en.AccountPage.description,
    });
  });
});
