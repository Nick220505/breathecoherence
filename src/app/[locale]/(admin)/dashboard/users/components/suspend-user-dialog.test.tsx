import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { UserSummary } from '@/features/users/types';

import { SuspendUserDialog } from './suspend-user-dialog';

const { mockBanUser, mockRefresh } = vi.hoisted(() => ({
  mockBanUser: vi.fn(),
  mockRefresh: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: () =>
    Object.assign((key: string) => key, {
      has: (key: string) => key === 'errors.UserHasUpcomingAppointmentsError',
    }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: mockRefresh }),
}));
vi.mock('@/lib/auth-client', () => ({
  authClient: { admin: { banUser: mockBanUser } },
}));

const user: UserSummary = {
  id: '1',
  name: 'John Doe',
  email: 'john@example.com',
  role: 'EMPLOYEE',
  banned: false,
  banReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const onOpenChange = vi.fn();

describe('SuspendUserDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockBanUser.mockResolvedValue({ data: {}, error: null });
    render(<SuspendUserDialog user={user} open onOpenChange={onOpenChange} />);
  });

  afterEach(cleanup);

  test('suspends the account with the reason and refreshes the list', async () => {
    const person = userEvent.setup();

    await person.type(
      screen.getByRole('textbox', { name: 'reason' }),
      ' Left the team ',
    );
    await person.click(screen.getByRole('button', { name: 'suspend' }));

    expect(mockBanUser).toHaveBeenCalledWith({
      userId: '1',
      banReason: 'Left the team',
    });
    expect(toast.success).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockRefresh).toHaveBeenCalled();
  });

  test('does not send a reason that is too long', async () => {
    const person = userEvent.setup();

    await person.click(screen.getByRole('textbox', { name: 'reason' }));
    await person.paste('a'.repeat(201));
    await person.click(screen.getByRole('button', { name: 'suspend' }));

    expect(await screen.findByText('reasonTooLong')).toBeInTheDocument();
    expect(mockBanUser).not.toHaveBeenCalled();
  });

  test.each([
    {
      code: 'UserHasUpcomingAppointmentsError',
      message: 'errors.UserHasUpcomingAppointmentsError',
    },
    { code: 'UNKNOWN', message: 'error' },
  ])('stays open and explains $code', async ({ code, message }) => {
    mockBanUser.mockResolvedValue({ data: null, error: { code } });
    const person = userEvent.setup();

    await person.click(screen.getByRole('button', { name: 'suspend' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('explains a lost connection', async () => {
    mockBanUser.mockRejectedValue(new Error('offline'));

    await userEvent.click(screen.getByRole('button', { name: 'suspend' }));

    expect(await screen.findByText('error')).toBeInTheDocument();
  });
});
